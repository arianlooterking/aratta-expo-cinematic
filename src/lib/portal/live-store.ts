"use client";

import type { RealtimePostgresChangesPayload, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/platform/database.types";
import { removeAvatar, uploadAvatar } from "../platform/pictures.ts";
import { googlePhotoUrl } from "./avatar.ts";
import { cutsAfter } from "./id-ranges.ts";
import { isLastingError, mergeReload, PortalStore, type AccessChoice, type AnyRow, type Collection, type FileBucket, type HistoryQuery, type MyProfilePatch } from "./store.ts";
import type { AuditEntry, Insert, MutationResult, Patch, PortalTable, Row } from "./types";

const PAGE = 1000;
/** Waits between tries when a list could not be loaded. */
const RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000];
/** Away longer than this, a phone may have dropped changes: read again. */
const AWAY_MS = 90_000;

function friendly(message: string | undefined) {
  if (!message) return "not-permitted";
  // The staff guards in the database, as short codes the screens translate.
  if (/your own role or status/i.test(message)) return "self-role";
  if (/remove your own staff access/i.test(message)) return "self-remove";
  if (/Only an owner/i.test(message)) return "owner-only";
  if (/At least one active owner/i.test(message)) return "last-owner";
  if (/email of a signed-in colleague/i.test(message)) return "email-locked";
  if (/Password must be 8 to 72/i.test(message)) return "password-length";
  if (/Restore access before setting a password/i.test(message)) return "password-suspended";
  if (/Only admins and owners set sign-in passwords/i.test(message)) return "not-permitted";
  if (/row-level security|permission denied|violates row/i.test(message)) return "not-permitted";
  if (/duplicate key|unique/i.test(message)) return "duplicate";
  if (/Failed to fetch|NetworkError|fetch failed/i.test(message)) return "offline";
  return message;
}

/** The shared Supabase database, kept current with realtime changes. */
export class LiveStore extends PortalStore {
  readonly mode = "live" as const;

  private client: SupabaseClient<Database> | null = null;
  private readonly connect: () => SupabaseClient<Database> | null;

  constructor(connect: () => SupabaseClient<Database> | null) {
    super();
    this.connect = connect;
  }

  // Connect on first use, in the browser only.
  private get sb(): SupabaseClient<Database> {
    this.client ??= this.connect();
    if (!this.client) throw new Error("Supabase is not configured");
    return this.client;
  }

  // postgrest-js can't infer rows from a generic table name; rows are typed by
  // the public methods instead.
  private from(table: PortalTable) {
    return this.sb.from(table as "booths");
  }

  protected start(c: Collection) {
    let cancelled = false;
    const realtimeFilter = c.filter ? `${c.filter.column}=eq.${c.filter.value}` : undefined;
    // A colleague loading a long list sends thousands of changes: shown in batches.
    let waiting: Array<{ row: AnyRow } | { gone: string }> = [];
    let flush: ReturnType<typeof setTimeout> | null = null;
    let wait = 40;
    const onChange = (payload: RealtimePostgresChangesPayload<AnyRow>) => {
      if (payload.eventType === "DELETE") {
        const id = (payload.old as Partial<AnyRow>).id;
        if (id) waiting.push({ gone: id });
      } else {
        const row = payload.new as Partial<AnyRow> | null;
        // Under heavy load a change can arrive without its row, or with only a
        // part of it. A half row must never reach a screen: read the list again.
        if (!row?.id || payload.errors?.length) return missed();
        waiting.push({ row: row as AnyRow });
      }
      flush ??= setTimeout(
        () => {
          flush = null;
          const changes = waiting;
          waiting = [];
          wait = changes.length > 10 ? 600 : 40;
          if (!cancelled) this.applyChanges(c.table, changes);
        },
        wait,
      );
    };

    let recheck: ReturnType<typeof setTimeout> | null = null;
    const missed = () => {
      recheck ??= setTimeout(() => {
        recheck = null;
        void load();
      }, 3_000);
    };

    let channel = this.sb
      .channel(`portal:${c.key}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: c.table, filter: realtimeFilter }, onChange)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: c.table, filter: realtimeFilter }, onChange);
    // Deletes can't be filtered; listen to all of them (only ids arrive).
    channel = channel.on("postgres_changes", { event: "DELETE", schema: "public", table: c.table }, onChange);

    // Loads the whole list. Runs at the start, after a failed try, and again
    // whenever changes may have been missed (connection back, phone unlocked).
    let loading = false;
    let again = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      if (cancelled) return;
      if (loading) {
        again = true;
        return;
      }
      loading = true;
      if (timer) clearTimeout(timer);
      timer = null;
      const before = c.state.rows;
      const { rows, error } = await this.readAll(c.table, c.filter);
      loading = false;
      if (cancelled) return;
      if (error) {
        const message = friendly(error);
        // Rows already on screen stay there, marked offline.
        this.setState(c, { status: before.length || c.state.status === "live" || c.state.status === "offline" ? "offline" : "error", error: message });
        if (!isLastingError(message)) timer = setTimeout(load, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)]);
        return;
      }
      tries = 0;
      this.setState(c, { rows: mergeReload(before, c.state.rows, rows), status: "live", error: null });
      if (again) {
        again = false;
        void load();
      }
    };

    let joined = false;
    channel.subscribe((status) => {
      if (cancelled) return;
      if (status === "SUBSCRIBED") {
        // The first time the list is already loading; later it is a reconnection.
        if (joined) void load();
        joined = true;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        if (c.state.status === "live") this.setState(c, { status: "offline" });
      }
    });
    const stopWatching = this.watchReturn(() => void load());
    void load();

    return () => {
      cancelled = true;
      if (flush) clearTimeout(flush);
      if (recheck) clearTimeout(recheck);
      if (timer) clearTimeout(timer);
      stopWatching();
      void this.sb.removeChannel(channel);
    };
  }

  async list<T extends PortalTable>(table: T) {
    const { rows, error } = await this.readAll(table, null);
    if (error) this.notify({ kind: "error", message: friendly(error) });
    return error ? null : (rows as unknown as Row<T>[]);
  }

  private async readAll(table: PortalTable, filter: Collection["filter"]): Promise<{ rows: AnyRow[]; error: string | null }> {
    const first = await this.readPage(table, filter, null, null);
    if (first.error || first.rows.length < PAGE) return first;
    // A long list: the rest comes in a few ranges at the same time.
    const last = first.rows[first.rows.length - 1].id;
    const cuts = cutsAfter(last, PAGE);
    const rest = await Promise.all([last, ...cuts].map((from, i) => this.readRange(table, filter, from, cuts[i] ?? null)));
    return { rows: [...first.rows, ...rest.flatMap((r) => r.rows)], error: rest.find((r) => r.error)?.error ?? null };
  }

  /** Every row after `from`, up to and including `to`. */
  private async readRange(table: PortalTable, filter: Collection["filter"], from: string, to: string | null): Promise<{ rows: AnyRow[]; error: string | null }> {
    const rows: AnyRow[] = [];
    // Each page starts after the last id of the one before. Counting rows from
    // the top instead would read every earlier page again, and would skip a row
    // when a colleague deletes one in between.
    for (;;) {
      const page = await this.readPage(table, filter, rows.at(-1)?.id ?? from, to);
      rows.push(...page.rows);
      if (page.error || page.rows.length < PAGE) return { rows, error: page.error };
    }
  }

  private async readPage(table: PortalTable, filter: Collection["filter"], after: string | null, to: string | null): Promise<{ rows: AnyRow[]; error: string | null }> {
    try {
      let query = this.from(table).select("*").order("id").limit(PAGE);
      if (after) query = query.gt("id", after);
      if (to) query = query.lte("id", to);
      if (filter) query = query.eq(filter.column as "id", filter.value);
      const { data, error } = await query;
      return error ? { rows: [], error: error.message || "offline" } : { rows: (data ?? []) as unknown as AnyRow[], error: null };
    } catch (e) {
      return { rows: [], error: e instanceof Error ? e.message : "offline" };
    }
  }

  /** Calls back when the connection returns, or the page is opened again after a while. */
  private watchReturn(onReturn: () => void) {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) {
        hiddenAt = 0;
        onReturn();
      }
    };
    window.addEventListener("online", onReturn);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", onReturn);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }

  async insert<T extends PortalTable>(table: T, row: Insert<T> & { id: string }): Promise<MutationResult<Row<T>>> {
    this.applyLocal(table, { type: "upsert", row: row as unknown as AnyRow, full: true });
    const { data, error } = await this.from(table).insert(row as never).select().maybeSingle();
    if (error || !data) {
      this.applyLocal(table, { type: "delete", id: row.id });
      const message = friendly(error?.message);
      this.notify({ kind: "error", message });
      return { ok: false, error: message };
    }
    this.applyLocal(table, { type: "upsert", row: data as unknown as AnyRow, full: true });
    return { ok: true, row: data as unknown as Row<T> };
  }

  async insertMany<T extends PortalTable>(table: T, rows: ReadonlyArray<Insert<T> & { id: string }>) {
    const CHUNK = 200;
    let saved = 0;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { data, error } = await this.from(table).insert(rows.slice(i, i + CHUNK) as never).select();
      if (error || !data) {
        this.notify({ kind: "error", message: friendly(error?.message) });
        return { ok: false, saved };
      }
      const added = data as unknown as AnyRow[];
      this.applyMany(table, added);
      saved += added.length;
    }
    return { ok: true, saved };
  }

  async update<T extends PortalTable>(table: T, id: string, patch: Patch<T>): Promise<MutationResult<Row<T>>> {
    const before = this.findRow(table, id);
    this.applyLocal(table, { type: "upsert", row: { ...(patch as object), id } as AnyRow, full: false });
    const { data, error } = await this.from(table).update(patch as never).eq("id", id).select().maybeSingle();
    if (error || !data) {
      if (before) this.applyLocal(table, { type: "upsert", row: before, full: true });
      const message = friendly(error?.message);
      this.notify({ kind: "error", message });
      return { ok: false, error: message };
    }
    this.applyLocal(table, { type: "upsert", row: data as unknown as AnyRow, full: true });
    return { ok: true, row: data as unknown as Row<T> };
  }

  async remove<T extends PortalTable>(table: T, id: string): Promise<MutationResult<Row<T>>> {
    const before = this.findRow(table, id);
    this.applyLocal(table, { type: "delete", id });
    const { data, error } = await this.from(table).delete().eq("id", id).select().maybeSingle();
    if (error || !data) {
      if (before) this.applyLocal(table, { type: "upsert", row: before, full: true });
      const message = friendly(error?.message);
      this.notify({ kind: "error", message });
      return { ok: false, error: message };
    }
    return { ok: true, row: data as unknown as Row<T> };
  }

  async markNotificationsRead(ids?: string[]) {
    const now = new Date().toISOString();
    for (const c of this.collectionsOf("notifications")) {
      for (const row of c.state.rows) {
        if (!row.read_at && (!ids || ids.includes(row.id))) {
          this.applyLocal("notifications", { type: "upsert", row: { id: row.id, read_at: now }, full: false });
        }
      }
    }
    await this.sb.rpc("mark_notifications_read", ids ? { p_ids: ids } : {});
  }

  async openDirect(staffId: string) {
    const { data, error } = await this.sb.rpc("chat_open_direct", { p_staff: staffId });
    if (error || !data) {
      const message = friendly(error?.message);
      this.notify({ kind: "error", message });
      return { ok: false as const, error: message };
    }
    const id = data as string;
    // Show the conversation at once instead of waiting for the live update.
    const [channel, members] = await Promise.all([
      this.from("chat_channels").select("*").eq("id", id).maybeSingle(),
      this.from("chat_members").select("*").eq("channel_id" as "id", id),
    ]);
    if (channel.data) this.applyLocal("chat_channels", { type: "upsert", row: channel.data as unknown as AnyRow, full: true });
    for (const row of (members.data ?? []) as unknown as AnyRow[]) this.applyLocal("chat_members", { type: "upsert", row, full: true });
    return { ok: true as const, id };
  }

  async setMyAvatar(staffId: string, avatar: string | null): Promise<MutationResult<Row<"staff_members">>> {
    const before = this.findRow("staff_members", staffId);
    this.applyLocal("staff_members", { type: "upsert", row: { id: staffId, avatar_url: avatar } as AnyRow, full: false });
    const { data, error } = await this.sb.rpc("set_my_avatar", { p_avatar: avatar });
    if (error || !data) {
      if (before) this.applyLocal("staff_members", { type: "upsert", row: before, full: true });
      const message = friendly(error?.message);
      this.notify({ kind: "error", message });
      return { ok: false, error: message };
    }
    const row = data as unknown as Row<"staff_members">;
    this.applyLocal("staff_members", { type: "upsert", row: row as unknown as AnyRow, full: true });
    return { ok: true, row };
  }

  async uploadMyPhoto(staffId: string, photo: File): Promise<MutationResult<Row<"staff_members">>> {
    const before = (this.findRow("staff_members", staffId) as { avatar_url?: string | null } | undefined)?.avatar_url;
    const avatar = await uploadAvatar(this.sb, photo);
    if (!avatar) return { ok: false, error: "The photo didn't upload" };
    const saved = await this.setMyAvatar(staffId, avatar);
    void removeAvatar(this.sb, saved.ok ? before : avatar);
    return saved;
  }

  async myGooglePhoto() {
    const { data } = await this.sb.auth.getSession();
    return googlePhotoUrl(data.session?.user.user_metadata);
  }

  async updateMyProfile(staffId: string, patch: MyProfilePatch): Promise<MutationResult<Row<"staff_members">>> {
    const before = this.findRow("staff_members", staffId);
    this.applyLocal("staff_members", { type: "upsert", row: { ...(patch as object), id: staffId } as AnyRow, full: false });
    const { data, error } = await this.sb.rpc("update_my_profile", {
      p_display_name: patch.display_name ?? undefined,
      p_job_title: patch.job_title === undefined ? undefined : (patch.job_title ?? ""),
      p_phone: patch.phone === undefined ? undefined : (patch.phone ?? ""),
      p_locale: patch.locale ?? undefined,
      p_bio: patch.bio === undefined ? undefined : (patch.bio ?? ""),
      p_skills: patch.skills ?? undefined,
    });
    if (error || !data) {
      if (before) this.applyLocal("staff_members", { type: "upsert", row: before, full: true });
      const message = friendly(error?.message);
      this.notify({ kind: "error", message });
      return { ok: false, error: message };
    }
    const row = data as unknown as Row<"staff_members">;
    this.applyLocal("staff_members", { type: "upsert", row: row as unknown as AnyRow, full: true });
    return { ok: true, row };
  }

  async setStaffPassword(staffId: string, password: string) {
    const { error } = await this.sb.rpc("staff_set_password", { p_staff: staffId, p_password: password });
    if (error) {
      const message = friendly(error.message);
      this.notify({ kind: "error", message });
      return { ok: false as const, error: message };
    }
    // The account is created on the server, which also activates an invite;
    // fetch the row so the screen shows it without waiting for the live update.
    const { data } = await this.from("staff_members").select("*").eq("id", staffId).maybeSingle();
    if (data) this.applyLocal("staff_members", { type: "upsert", row: data as unknown as AnyRow, full: true });
    return { ok: true as const };
  }

  // Access requests are decided by functions in the database, which also
  // check the caller; the raw message goes back so the screen can explain it.
  private async refetch<T extends PortalTable>(table: T, column: string, value: string) {
    const { data } = await this.from(table).select("*").eq(column as "id", value);
    for (const row of (data ?? []) as unknown as AnyRow[]) this.applyLocal(table, { type: "upsert", row, full: true });
  }

  async approveAccessRequest(requestId: string, choice: AccessChoice) {
    const { data, error } = await this.sb.rpc("access_request_approve", {
      p_request: requestId,
      p_role: choice.role,
      p_departments: choice.departments,
      p_teams: choice.teamIds,
    });
    if (error || !data) return { ok: false as const, error: error?.message ?? "unknown" };
    const staffId = data as string;
    await Promise.all([this.refetch("access_requests", "id", requestId), this.refetch("staff_members", "id", staffId)]);
    for (const teamId of choice.teamIds) await this.refetch("teams", "id", teamId);
    return { ok: true as const, staffId };
  }

  async declineAccessRequest(requestId: string, reason: string | null) {
    const { error } = await this.sb.rpc("access_request_decline", { p_request: requestId, p_reason: reason });
    if (error) return { ok: false as const, error: error.message };
    await this.refetch("access_requests", "id", requestId);
    return { ok: true as const };
  }

  async setAccessRequestsOpen(open: boolean) {
    const { error } = await this.sb.rpc("set_access_requests_open", { p_open: open });
    if (error) return { ok: false as const, error: error.message };
    await this.refetch("access_settings", "singleton", "true");
    return { ok: true as const };
  }

  async history(query: HistoryQuery) {
    let q = this.sb
      .from("audit_log")
      .select("id, occurred_at, table_name, row_id, action, actor_id, changes")
      .in("table_name", query.tables)
      .order("occurred_at", { ascending: false })
      .limit(query.limit ?? 100);
    if (query.rowId) q = q.eq("row_id", query.rowId);
    const { data, error } = await q;
    if (error) return { ok: false as const, error: friendly(error.message) };
    const entries = (data ?? []).map((e) => ({ ...e, id: String(e.id), changes: (e.changes ?? {}) as Record<string, unknown> })) as AuditEntry[];
    return { ok: true as const, entries };
  }

  async uploadFile(bucket: FileBucket, path: string, file: File) {
    const { error } = await this.sb.storage.from(bucket).upload(path, file, { upsert: true, contentType: file.type });
    if (error) return { ok: false as const, error: friendly(error.message) };
    return { ok: true as const, path };
  }

  async removeFiles(bucket: FileBucket, paths: string[]) {
    if (!paths.length) return { ok: true as const };
    const { error } = await this.sb.storage.from(bucket).remove(paths);
    if (error) return { ok: false as const, error: friendly(error.message) };
    return { ok: true as const };
  }

  async fileUrl(bucket: FileBucket, path: string) {
    if (bucket === "website") return this.sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    const { data } = await this.sb.storage.from(bucket).createSignedUrl(path, 60 * 60);
    return data?.signedUrl ?? null;
  }
}
