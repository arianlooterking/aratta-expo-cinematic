// The lessons of the portal: a guided tour on the real page, two short
// questions, and for most of them a practice with sample data. Written for
// someone who has never seen the portal and has nobody next to them to ask.
// Pure data, so tests can check every lesson in Node.

export type Text = { fa: string; en: string };
export type Section = "start" | "ops" | "sales" | "money" | "lead";
export type LessonKey =
  | "welcome"
  | "mywork"
  | "install"
  | "tasks"
  | "chat"
  | "assistant"
  | "map"
  | "booth"
  | "handover"
  | "equipment"
  | "problems"
  | "upcoming"
  | "exhibitions"
  | "crm"
  | "company"
  | "pipeline"
  | "contracts"
  | "website"
  | "site-content"
  | "accounting"
  | "invoice"
  | "books"
  | "overview"
  | "team"
  | "record";

export type Step = { target?: string; title: Text; body: Text };
export type Question = { ask: Text; options: Text[]; answer: number; why: Text };
/** What the practice looks for in the sample data. See practice.ts. */
export type Check =
  | "task-started"
  | "task-finished"
  | "task-made"
  | "own-task-done"
  | "message-sent"
  | "booth-given"
  | "booth-contracted"
  | "booth-step"
  | "furniture-added"
  | "item-delivered"
  | "booth-delivered"
  | "item-made"
  | "stock-changed"
  | "problem-raised"
  | "problem-solved"
  | "company-made"
  | "call-logged"
  | "follow-up-set"
  | "stage-moved"
  | "contract-signed"
  | "request-answered"
  | "payment-recorded"
  | "invoice-made"
  | "invoice-issued"
  | "cost-added"
  | "task-given";
export type Practice = { title: Text; route: string; steps: Array<{ check: Check; text: Text }> };

export type Lesson = {
  key: LessonKey;
  section: Section;
  /** Only for people who may do this. */
  need?: "finance" | "manage";
  title: Text;
  /** What you can do afterwards, in one line. */
  gain: Text;
  /** The page it runs on, after /staff. A single record (a company, a booth, an invoice) is found when it starts. */
  route: string;
  record?: "company" | "booth" | "invoice";
  steps: Step[];
  quiz: Question[];
  practice?: Practice;
};

export const SECTIONS: Record<Section, { title: Text; hint: Text; badge: Text }> = {
  start: {
    title: { fa: "شروع کار", en: "First steps" },
    hint: { fa: "همه با همین چند درس شروع می کنند.", en: "Everyone starts with these." },
    badge: { fa: "آماده کار", en: "Ready to work" },
  },
  ops: {
    title: { fa: "سالن و تجهیزات", en: "Halls and equipment" },
    hint: { fa: "نقشه، غرفه، تحویل، انبار و مشکلات.", en: "Map, booths, handover, store room and problems." },
    badge: { fa: "کاربلد سالن", en: "Hall expert" },
  },
  sales: {
    title: { fa: "فروش و مشتریان", en: "Sales and clients" },
    hint: { fa: "شرکت ها، پیگیری، قرارداد و درخواست های سایت.", en: "Companies, follow-ups, contracts and website requests." },
    badge: { fa: "کاربلد فروش", en: "Sales expert" },
  },
  money: {
    title: { fa: "حسابداری", en: "Accounting" },
    hint: { fa: "فاکتور، دریافتی، چک، هزینه و سود.", en: "Invoices, payments, cheques, costs and profit." },
    badge: { fa: "کاربلد حساب", en: "Accounts expert" },
  },
  lead: {
    title: { fa: "برای مدیران", en: "For managers" },
    hint: { fa: "سپردن کار، تیم و کارنامه همکاران.", en: "Giving work, the team and everyone's record." },
    badge: { fa: "سرپرست خوب", en: "Good lead" },
  },
};
export const SECTION_ORDER: Section[] = ["start", "ops", "sales", "money", "lead"];

export const LESSONS: Lesson[] = [
  /* ------------------------------------------------------------- Start */
  {
    key: "welcome",
    section: "start",
    title: { fa: "آشنایی با پورتال", en: "Getting around" },
    gain: { fa: "می دانید هر چیز کجاست.", en: "You know where everything is." },
    route: "",
    steps: [
      {
        title: { fa: "خوش آمدید", en: "Welcome" },
        body: {
          fa: "همه کار نمایشگاه این جاست: نقشه سالن، فروش، حساب، تحویل و کارهای تیم. قدم به قدم جای هر چیز را نشانتان می دهم. یک دقیقه طول می کشد.",
          en: "All the work of an exhibition is here: hall map, sales, money, handover and the team's tasks. I'll show you where things are, step by step. It takes a minute.",
        },
      },
      {
        target: "exhibition",
        title: { fa: "اول نمایشگاه را ببینید", en: "First, look at the exhibition" },
        body: {
          fa: "این جا نوشته روی کدام نمایشگاه کار می کنید. هر چه در صفحه ها می بینید مال همین نمایشگاه است. برای نمایشگاه دیگر، روی همین بزنید.",
          en: "This says which exhibition you're working on. Everything on the pages belongs to it. Tap it to switch to another one.",
        },
      },
      {
        target: "nav",
        title: { fa: "بخش ها", en: "The sections" },
        body: {
          fa: "از این جا به هر بخش می روید. عدد کنار نام یعنی آن جا کاری منتظر است. در گوشی، بقیه بخش ها زیر «بیشتر» است.",
          en: "Go to any section from here. A number beside a name means something is waiting there. On a phone, the rest is under More.",
        },
      },
      {
        target: "quick-add",
        title: { fa: "ثبت سریع", en: "Quick add" },
        body: {
          fa: "تماس، شرکت تازه یا کار تازه را از هر صفحه ای با همین دکمه ثبت کنید.",
          en: "Log a call, a new company or a new task from any page with this button.",
        },
      },
      {
        target: "search",
        title: { fa: "جستجو", en: "Search" },
        body: {
          fa: "نام شرکت یا شماره غرفه را بنویسید تا همان باز شود.",
          en: "Type a company's name or a booth number to open it.",
        },
      },
      {
        target: "inbox",
        title: { fa: "زنگ خبرها", en: "The bell" },
        body: {
          fa: "وقتی کاری به شما بسپارند، این جا عدد قرمز می بینید. هر روز یک بار نگاهش کنید.",
          en: "When someone gives you work, a red number appears here. Look at it once a day.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "می خواهید روی نمایشگاه دیگری کار کنید. چه می کنید؟", en: "You want to work on another exhibition. What do you do?" },
        options: [
          { fa: "از سامانه خارج می شوم و دوباره وارد می شوم", en: "Sign out and in again" },
          { fa: "روی نام نمایشگاه می زنم و دیگری را انتخاب می کنم", en: "Tap the exhibition's name and pick another" },
          { fa: "به مدیر زنگ می زنم", en: "Call the manager" },
        ],
        answer: 1,
        why: { fa: "نام نمایشگاه همیشه بالای صفحه یا بالای منو است.", en: "Its name is always at the top of the page or the menu." },
      },
      {
        ask: { fa: "عدد قرمز روی زنگ یعنی چه؟", en: "What does the red number on the bell mean?" },
        options: [
          { fa: "سامانه خراب شده", en: "The portal is broken" },
          { fa: "اینترنت قطع است", en: "The internet is down" },
          { fa: "خبر یا کار تازه ای برای شما آمده", en: "There is news or work for you" },
        ],
        answer: 2,
        why: { fa: "روی زنگ بزنید و بخوانید؛ با زدن روی هر خبر، همان کار باز می شود.", en: "Tap the bell to read it; tapping an item opens that work." },
      },
    ],
  },
  {
    key: "mywork",
    section: "start",
    title: { fa: "میز کار من", en: "My work" },
    gain: { fa: "می دانید امروز چه کاری با شماست.", en: "You know what is yours to do today." },
    route: "?view=desk",
    steps: [
      {
        target: "my-tasks",
        title: { fa: "کارهای شما", en: "Your tasks" },
        body: {
          fa: "هر کاری که به شما سپرده اند این جاست، به ترتیب مهلت. کارِ دیر شده بالای همه است.",
          en: "Everything given to you, in the order it is due. Late work comes first.",
        },
      },
      {
        target: "my-tasks",
        title: { fa: "شروع، انجام شد، گیر کرده ام", en: "Start, done, stuck" },
        body: {
          fa: "وقتی دست به کار شدید «شروع» را بزنید و در پایان «انجام شد». اگر کار جلو نمی رود «گیر کرده ام» را بزنید و بنویسید چرا؛ این عیب نیست، کمک می آید.",
          en: "Tap Start when you begin and Done when you finish. If you can't go on, tap I'm stuck and say why. That's fine, it brings help.",
        },
      },
      {
        target: "my-section",
        title: { fa: "بخش شما", en: "Your section" },
        body: {
          fa: "چیزهایی که در بخش شما رسیدگی می خواهد یا در جریان است: مثلا غرفه ای که تجهیزاتش باید برسد. پایین تر، کار بخش های دیگر است؛ هر جا توانستید کمک کنید «برمی دارم» را بزنید.",
          en: "What needs attention or is under way in your section, such as a booth waiting for its furniture. Further down is the other sections' work; tap I'll take it wherever you can help.",
        },
      },
      {
        target: "my-shortcuts",
        title: { fa: "میانبرها", en: "Shortcuts" },
        body: {
          fa: "جاهایی که بیشتر از همه لازم دارید، با یک ضربه باز می شود.",
          en: "The places you need most, one tap away.",
        },
      },
      {
        target: "arrange-home",
        title: { fa: "این صفحه را مال خودتان کنید", en: "Make this page yours" },
        body: {
          fa: "با «چیدن صفحه» می گویید کار شما در کدام بخش است، کدام کارت ها بالاتر باشند و کدام میانبرها را می خواهید. اگر صفحه ای را زیاد باز کنید، خود پورتال هم پیشنهاد می دهد.",
          en: "With Arrange you say which part of the work is yours, which cards come first and which shortcuts you want. If you open a page often, the portal suggests it too.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "کاری را شروع کرده اید ولی وسیله اش نرسیده. چه می کنید؟", en: "You started a job but the parts haven't come. What do you do?" },
        options: [
          { fa: "«گیر کرده ام» را می زنم و دلیلش را می نویسم", en: "Tap I'm stuck and say why" },
          { fa: "«انجام شد» را می زنم تا از فهرست برود", en: "Tap Done so it leaves the list" },
          { fa: "هیچ کاری نمی کنم", en: "Nothing" },
        ],
        answer: 0,
        why: { fa: "همان لحظه کسی که کار را سپرده خبردار می شود و می تواند کمک کند.", en: "Whoever gave you the job hears at once and can help." },
      },
      {
        ask: { fa: "کدام کار بالای فهرست می آید؟", en: "Which task comes first in the list?" },
        options: [
          { fa: "کاری که آخر از همه ساخته شده", en: "The newest one" },
          { fa: "کاری که مهلتش گذشته یا نزدیک تر است", en: "The one that is late or due soonest" },
          { fa: "کاری که نامش با الف شروع می شود", en: "The first by name" },
        ],
        answer: 1,
        why: { fa: "پس همیشه از بالا شروع کنید.", en: "So always start from the top." },
      },
    ],
    practice: {
      title: { fa: "یک کار را تا آخر ببرید", en: "Take one job to the end" },
      route: "?view=desk",
      steps: [
        { check: "task-started", text: { fa: "در «کارهای من» دکمه «شروع» را بزنید", en: "In My tasks, tap Start" } },
        { check: "own-task-done", text: { fa: "حالا «انجام شد» را بزنید", en: "Now tap Done" } },
      ],
    },
  },
  {
    key: "install",
    section: "start",
    title: { fa: "اپ روی صفحه گوشی", en: "On your home screen" },
    gain: { fa: "پورتال با یک ضربه باز می شود، مثل بقیه اپ ها.", en: "The portal opens with one tap, like your other apps." },
    route: "/app",
    steps: [
      {
        title: { fa: "همین پورتال، مثل یک اپ", en: "This portal, as an app" },
        body: {
          fa: "لازم نیست هر بار نشانی را بنویسید. پورتال را روی صفحه گوشی می گذارید و از همان جا، تمام صفحه، باز می کنید. همیشه هم آخرین نسخه است.",
          en: "No need to type the address each time. Put the portal on your home screen and open it from there, full screen. It is always the latest version.",
        },
      },
      {
        target: "install-steps",
        title: { fa: "آیفون یا اندروید", en: "iPhone or Android" },
        body: {
          fa: "گوشی خود را انتخاب کنید و قدم ها را یکی یکی بروید. نصب از Safari در آیفون و از Chrome در اندروید انجام می شود، نه از داخل تلگرام یا اینستاگرام.",
          en: "Pick your phone and follow the steps one by one. Do it in Safari on an iPhone and in Chrome on Android, not from inside Telegram or Instagram.",
        },
      },
      {
        title: { fa: "یک بار وارد شوید", en: "Sign in once" },
        body: {
          fa: "اپ را که باز کردید، یک بار با همان جیمیل وارد شوید. دفعه های بعد خودش وارد است. روی زنگ هم بزنید و «نمایش اعلان» را روشن کنید.",
          en: "When you open the app, sign in once with the same Gmail. After that it remembers you. Tap the bell too and turn on notifications.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "لینک پورتال را در تلگرام باز کرده اید و گزینه نصب نیست. چه می کنید؟", en: "You opened the link inside Telegram and can't find the install option. What now?" },
        options: [
          { fa: "همان نشانی را در Safari یا Chrome باز می کنم", en: "Open the same address in Safari or Chrome" },
          { fa: "گوشی را عوض می کنم", en: "Get another phone" },
          { fa: "هر بار از تلگرام وارد می شوم", en: "Always go in through Telegram" },
        ],
        answer: 0,
        why: { fa: "فقط مرورگر خود گوشی می تواند اپ را روی صفحه بگذارد.", en: "Only the phone's own browser can put it on the home screen." },
      },
      {
        ask: { fa: "برای گرفتن نسخه تازه اپ چه باید کرد؟", en: "How do you get a new version of the app?" },
        options: [
          { fa: "آن را پاک و دوباره نصب می کنم", en: "Delete and install it again" },
          { fa: "هیچ کار، همیشه آخرین نسخه باز می شود", en: "Nothing, it always opens the latest one" },
          { fa: "از مدیر فایل تازه می گیرم", en: "Ask a manager for a new file" },
        ],
        answer: 1,
        why: { fa: "اپ همان پورتال است و هر بار از اینترنت تازه می شود.", en: "The app is the portal itself and is fresh each time it opens." },
      },
    ],
  },
  {
    key: "tasks",
    section: "start",
    title: { fa: "کارها", en: "Tasks" },
    gain: { fa: "کار می سازید، می سپارید و جلو می برید.", en: "You can make tasks, hand them out and move them on." },
    route: "/tasks",
    steps: [
      {
        target: "tasks-views",
        title: { fa: "تابلو یا کارهای من", en: "Board or my tasks" },
        body: { fa: "«تابلو» کارهای همه تیم است. «کارهای من» فقط مال شما.", en: "The board shows the whole team. My tasks shows only yours." },
      },
      {
        target: "tasks-new",
        title: { fa: "کار جدید", en: "New task" },
        body: {
          fa: "بنویسید چه کاری، چه کسی و تا کی. می توانید آن را به یک غرفه یا شرکت وصل کنید. همکارتان همان لحظه خبردار می شود.",
          en: "Say what, who and by when. You can link it to a booth or company. Your colleague hears at once.",
        },
      },
      {
        target: "tasks-board",
        title: { fa: "جلو بردن کار", en: "Moving a task along" },
        body: {
          fa: "هر ستون یک مرحله است. کارت را بکشید و در ستون بعد رها کنید، یا بازش کنید و وضعیت را عوض کنید.",
          en: "Each column is a stage. Drag a card to the next column, or open it and change its status.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "می خواهید همکارتان کاری را تا فردا انجام دهد. بهترین راه چیست؟", en: "You need a colleague to do something by tomorrow. Best way?" },
        options: [
          { fa: "یک کار جدید با نام او و مهلت فردا می سازم", en: "Make a task with their name, due tomorrow" },
          { fa: "روی کاغذ می نویسم", en: "Write it on paper" },
          { fa: "فقط تلفنی می گویم", en: "Only tell them by phone" },
        ],
        answer: 0,
        why: { fa: "کار ثبت شده گم نمی شود و هر دو می بینید به کجا رسیده.", en: "A recorded task is never lost, and you both see where it stands." },
      },
      {
        ask: { fa: "کاری که شما سپرده اید تمام می شود. از کجا می فهمید؟", en: "A task you gave is finished. How do you find out?" },
        options: [
          { fa: "باید هر ساعت تابلو را نگاه کنم", en: "I check the board every hour" },
          { fa: "نمی شود فهمید", en: "I can't" },
          { fa: "خبرش در زنگ می آید", en: "The bell tells me" },
        ],
        answer: 2,
        why: { fa: "هر تغییر وضعیت، به کسی که کار را ساخته خبر داده می شود.", en: "Every status change is sent to whoever made the task." },
      },
    ],
    practice: {
      title: { fa: "یک کار بسازید و تمامش کنید", en: "Make a task and finish it" },
      route: "/tasks",
      steps: [
        { check: "task-made", text: { fa: "«کار جدید» را بزنید، عنوانی بنویسید و ذخیره کنید", en: "Tap New task, give it a title and save" } },
        { check: "task-finished", text: { fa: "کارت آن را به «انجام شد» ببرید، یا بازش کنید و وضعیت را عوض کنید", en: "Move its card to Done, or open it and change the status" } },
      ],
    },
  },
  {
    key: "chat",
    section: "start",
    title: { fa: "گفتگو با همکاران", en: "Team chat" },
    gain: { fa: "به جای چند گروه پراکنده، همه حرف ها یک جاست.", en: "All the talk in one place instead of scattered groups." },
    route: "/chat",
    steps: [
      {
        target: "chat-list",
        title: { fa: "کانال ها و پیام ها", en: "Channels and messages" },
        body: {
          fa: "کانال یعنی گروه: مثلا «فروش» یا «اجرا و سالن». پایین تر پیام های دو نفره است. عدد یعنی پیام نخوانده.",
          en: "A channel is a group, such as Sales or Halls. Below are one-to-one messages. A number means unread.",
        },
      },
      {
        target: "chat-new",
        title: { fa: "پیام به یک همکار", en: "Message a colleague" },
        body: { fa: "این دکمه را بزنید، همکار را انتخاب کنید و بنویسید. عکس و فایل هم می شود فرستاد.", en: "Tap this, pick a colleague and write. You can send photos and files too." },
      },
      {
        title: { fa: "نام بردن با @", en: "Calling someone with @" },
        body: {
          fa: "در گروه، اگر @ بزنید و نام کسی را انتخاب کنید، برای او خبر جدا می رود. وقتی جواب یک نفر خاص را می خواهید همین کار را بکنید.",
          en: "In a group, type @ and pick a name, and that person gets their own alert. Do this when you need an answer from one person.",
        },
      },
      {
        target: "chat-write",
        title: { fa: "درخواست از همکار", en: "Ask a colleague for something" },
        body: {
          fa: "داخل هر گفتگو دکمه + را بزنید و «درخواست از همکار» را انتخاب کنید: چه می خواهید، از چه کسی، تا کی. درخواست مثل یک کارت در گفتگو می ماند و همه می بینند شروع شده یا تمام شده است.",
          en: "Inside a chat tap + and choose “Ask a colleague for something”: what, from whom, by when. The request stays in the chat as a card, and everyone sees whether it is started or done.",
        },
      },
      {
        target: "chat-write",
        title: { fa: "ستاره یعنی هوش مصنوعی", en: "The star means AI" },
        body: {
          fa: "ستاره کنار جای نوشتن را بزنید و از دستیار بپرسید؛ جواب همان جا می آید. اگر همکاری جواب نداد، از دستیار او بپرسید کارش به کجا رسیده. پیامی که کنار عکسش ستاره دارد را هوش مصنوعی نوشته، نه خود آن شخص.",
          en: "Tap the star beside the box and ask the assistant; the answer comes right there. If a colleague doesn't answer, ask their assistant how their work is going. A message with a star on the picture was written by AI, not by that person.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "کاری به کسی می سپارید که نباید فراموش شود. گفتگو کافی است؟", en: "You give someone a job that must not be forgotten. Is chat enough?" },
        options: [
          { fa: "نه، با «درخواست از همکار» آن را به کار تبدیل می کنم", en: "No, I make it a request, so it becomes a task" },
          { fa: "بله، پیام همیشه کافی است", en: "Yes, a message is always enough" },
          { fa: "بهتر است هیچ جا ننویسم", en: "Better not write it at all" },
        ],
        answer: 0,
        why: { fa: "پیام در گفتگو بالا می رود و گم می شود؛ کار با مهلت می ماند.", en: "Messages scroll away; a task stays, with its deadline." },
      },
      {
        ask: { fa: "پیامی آمده که روی عکس رضا یک ستاره دارد. چه کسی آن را نوشته است؟", en: "A message shows a star on a colleague's picture. Who wrote it?" },
        options: [
          { fa: "خود رضا", en: "The colleague" },
          { fa: "مدیر", en: "The manager" },
          { fa: "دستیار هوش مصنوعی او", en: "Their AI assistant" },
        ],
        answer: 2,
        why: { fa: "دستیار فقط چیزی را می گوید که در سامانه هست. تصمیم و قول با خود رضاست.", en: "The assistant only says what the portal shows. Decisions and promises are the person's." },
      },
    ],
    practice: {
      title: { fa: "یک پیام بفرستید", en: "Send a message" },
      route: "/chat",
      steps: [{ check: "message-sent", text: { fa: "یک کانال را باز کنید، سلام بنویسید و بفرستید", en: "Open a channel, write hello and send it" } }],
    },
  },
  {
    key: "assistant",
    section: "start",
    title: { fa: "دستیار هوشمند", en: "AI assistant" },
    gain: { fa: "کار را می گویید و دستیار انجام می دهد.", en: "You say the job and the assistant does it." },
    route: "/assistant",
    steps: [
      {
        target: "assistant-box",
        title: { fa: "همان طور که حرف می زنید بنویسید", en: "Write the way you talk" },
        body: {
          fa: "مثلا: «با شرکت فلان تماس گرفتم، دوشنبه دوباره زنگ بزنم». دستیار خودش تماس و پیگیری را ثبت می کند. چند کار را هم می شود در یک پیام گفت.",
          en: "For example: “I called this company, call again on Monday”. The assistant logs the call and the follow-up. You can say several jobs in one message.",
        },
      },
      {
        target: "assistant-box",
        title: { fa: "از همکار هم می پرسد", en: "It asks colleagues too" },
        body: {
          fa: "بنویسید «از سارا بپرس فهرست تجهیزات کی آماده است». دستیار پیام را با ستاره برای او می فرستد و جواب در گفتگوی تیم می آید.",
          en: "Write “ask Sara when the furniture list is ready”. The assistant sends her the message, marked with a star, and the answer arrives in the team chat.",
        },
      },
      {
        target: "assistant-ready",
        title: { fa: "سوال های آماده", en: "Ready questions" },
        body: { fa: "با یک لمس جواب بگیرید: چه کسی بدهکار است، کدام غرفه آزاد است، امروز با چه کسی تماس بگیرید.", en: "One tap for an answer: who owes money, which booths are free, who to call today." },
      },
      {
        title: { fa: "همیشه نتیجه را ببینید", en: "Always look at the result" },
        body: {
          fa: "دستیار هر کاری را که انجام داده نشان می دهد. اگر اشتباه بود، واگرد را بزنید. او فقط کارهایی را می کند که خود شما هم اجازه اش را دارید.",
          en: "It shows each thing it did. If something is wrong, undo it. It can only do what you are allowed to do yourself.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "دستیار چیزی را اشتباه ثبت کرد. چه می کنید؟", en: "The assistant recorded something wrong. What do you do?" },
        options: [
          { fa: "دیگر از سامانه استفاده نمی کنم", en: "Stop using the portal" },
          { fa: "واگرد را می زنم یا خودم اصلاحش می کنم", en: "Undo it, or fix it myself" },
          { fa: "به کسی چیزی نمی گویم", en: "Tell nobody" },
        ],
        answer: 1,
        why: { fa: "مسئول درستی کار همیشه خود ما هستیم، پس نتیجه را نگاه می کنیم.", en: "We are responsible for our work, so we look at the result." },
      },
      {
        ask: { fa: "می شود چند کار را با هم به دستیار گفت؟", en: "Can you give it several jobs at once?" },
        options: [
          { fa: "نه، فقط یکی", en: "No, only one" },
          { fa: "فقط به انگلیسی", en: "Only in English" },
          { fa: "بله، در یک پیام و به فارسی ساده", en: "Yes, in one message and plain words" },
        ],
        answer: 2,
        why: { fa: "هر کدام را جدا انجام می دهد و جدا نشان می دهد.", en: "It does each one and shows each one." },
      },
    ],
  },
  /* --------------------------------------------------------------- Ops */
  {
    key: "map",
    section: "ops",
    title: { fa: "نقشه سالن", en: "Hall map" },
    gain: { fa: "غرفه آزاد را پیدا می کنید و به شرکت می دهید.", en: "You can find a free booth and give it to a company." },
    route: "/map",
    steps: [
      {
        target: "map-halls",
        title: { fa: "سالن ها", en: "Halls" },
        body: { fa: "سالن را انتخاب کنید. عدد کنار نام، تعداد غرفه های آن است.", en: "Pick a hall. The number is how many booths it has." },
      },
      {
        target: "map-layers",
        title: { fa: "فروش، تجهیزات، روند کار", en: "Sales, furniture, work" },
        body: {
          fa: "سه نگاه به یک نقشه: فروش می گوید کدام غرفه آزاد یا فروخته است؛ تجهیزات می گوید چه چیزی باید برسد؛ روند کار می گوید ساخت به کجا رسیده.",
          en: "Three views of one map: sales shows free and sold booths, furniture shows what must arrive, work shows how far building is.",
        },
      },
      {
        target: "map-legend",
        title: { fa: "معنی رنگ ها", en: "What the colours mean" },
        body: { fa: "هر رنگ یک وضعیت است. روی هر کدام بزنید تا فقط همان غرفه ها پررنگ بمانند.", en: "Each colour is a status. Tap one to keep only those booths bright." },
      },
      {
        target: "map-legend",
        title: { fa: "فضای خودمان و غرفه رایگان", en: "Our own spaces and free stands" },
        body: {
          fa: "بنفش یعنی فضای خودمان، مثل ستاد برگزاری نمایشگاه. صورتی یعنی غرفه ای که رایگان داده ایم، مثلا به یک خیریه. این ها فروشی نیستند. برای علامت زدن، غرفه آزاد را باز کنید و «فضای خودمان یا رایگان» را بزنید.",
          en: "Violet is our own space, such as the organiser's office. Pink is a stand we gave free of charge, for example to a charity. They aren't for sale. To mark one, open a free booth and tap Our own or free of charge.",
        },
      },
      {
        target: "map-canvas",
        title: { fa: "روی غرفه بزنید", en: "Tap a booth" },
        body: {
          fa: "پرونده غرفه باز می شود. با دو انگشت یا چرخ ماوس بزرگ کنید و با کشیدن جابجا شوید. غرفه قرمز یعنی مشکلی دارد.",
          en: "Its file opens. Pinch or scroll to zoom, drag to move. A red booth has a problem.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "غرفه ای روی نقشه قرمز است. یعنی چه؟", en: "A booth is red on the map. What does it mean?" },
        options: [
          { fa: "گران است", en: "It is expensive" },
          { fa: "مشکلی دارد که هنوز حل نشده", en: "It has an open problem" },
          { fa: "فروخته شده", en: "It is sold" },
        ],
        answer: 1,
        why: { fa: "تا وقتی کسی مشکل را حل شده نزند، برای همه قرمز می ماند.", en: "It stays red for everyone until someone marks the problem solved." },
      },
      {
        ask: { fa: "مشتری می پرسد کدام غرفه ها آزادند. کدام نگاه را باز می کنید؟", en: "A client asks which booths are free. Which view do you open?" },
        options: [
          { fa: "فروش", en: "Sales" },
          { fa: "تجهیزات", en: "Furniture" },
          { fa: "روند کار", en: "Work" },
        ],
        answer: 0,
        why: { fa: "در نگاه فروش، روی «آزاد» بزنید تا فقط غرفه های آزاد پررنگ شوند.", en: "In the sales view, tap Free to see only those booths." },
      },
    ],
    practice: {
      title: { fa: "یک غرفه را به شرکت بدهید", en: "Give a booth to a company" },
      route: "/map",
      steps: [
        { check: "booth-given", text: { fa: "روی یک غرفه آزاد بزنید و «واگذاری به شرکت» را انتخاب کنید", en: "Tap a free booth and choose Give to a company" } },
        { check: "booth-contracted", text: { fa: "وضعیت یک غرفه رزرو شده را به «قرارداد» ببرید", en: "Move a reserved booth on to Contract" } },
      ],
    },
  },
  {
    key: "booth",
    section: "ops",
    title: { fa: "پرونده غرفه", en: "A booth's file" },
    gain: { fa: "تجهیزات و پیشرفت ساخت هر غرفه را ثبت می کنید.", en: "You can record a booth's furniture and progress." },
    route: "/map",
    record: "booth",
    steps: [
      {
        target: "booth-managers",
        title: { fa: "مسئول غرفه", en: "Who looks after it" },
        body: { fa: "این جا معلوم است غرفه زیر نظر چه کسی است. سوال درباره غرفه را از او بپرسید.", en: "This shows who looks after the booth. Ask them about it." },
      },
      {
        target: "booth-tabs",
        title: { fa: "چهار برگه", en: "Four tabs" },
        body: {
          fa: "فروش: شرکت، قیمت و پرداخت. تجهیزات: میز و صندلی و هر چه باید برسد. روند کار: ساخت، برق و تحویل. مشخصات: اندازه و یادداشت.",
          en: "Sales: company, price and payments. Furniture: everything that must arrive. Work: build, power, handover. Details: size and notes.",
        },
      },
      {
        target: "booth-tabs",
        title: { fa: "هر کاری شد همان جا تیک بزنید", en: "Tick it on the spot" },
        body: {
          fa: "وقتی ساخت یا برق غرفه تمام شد، در «روند کار» تیک بزنید. نام شما و ساعتش ثبت می شود و دیگر کسی زنگ نمی زند که بپرسد.",
          en: "When the build or power is finished, tick it under Work. Your name and the time are saved, and nobody needs to phone and ask.",
        },
      },
    ],
    quiz: [
      {
        ask: { fa: "برق غرفه وصل شد. کجا ثبتش می کنید؟", en: "The booth's power is on. Where do you record it?" },
        options: [
          { fa: "در برگه «روند کار» همان غرفه", en: "Under Work in that booth's file" },
          { fa: "در حسابداری", en: "In accounting" },
          { fa: "لازم نیست ثبت شود", en: "No need to record it" },
        ],
        answer: 0,
        why: { fa: "با یک تیک، همه روی نقشه می بینند.", en: "One tick, and everyone sees it on the map." },
      },
      {
        ask: { fa: "شرکت دو صندلی بیشتر می خواهد. کدام برگه؟", en: "The company wants two more chairs. Which tab?" },
        options: [
          { fa: "مشخصات", en: "Details" },
          { fa: "فروش", en: "Sales" },
          { fa: "تجهیزات", en: "Furniture" },
        ],
        answer: 2,
        why: { fa: "بعد از ثبت، تیم تحویل هم آن را در فهرست خودش می بیند.", en: "Once saved, the delivery crew sees it in their list too." },
      },
    ],
    practice: {
      title: { fa: "یک غرفه را جلو ببرید", en: "Move a booth forward" },
      route: "/map",
      steps: [
        { check: "booth-step", text: { fa: "یک غرفه فروخته شده را باز کنید و در «روند کار» یک مرحله را تیک بزنید", en: "Open a sold booth and tick a step under Work" } },
        { check: "furniture-added", text: { fa: "در برگه «تجهیزات» یک قلم اضافه کنید", en: "Add an item under Furniture" } },
      ],
    },
  },
  {
    key: "handover",
    section: "ops",
    title: { fa: "تحویل و جمع آوری", en: "Handover" },
    gain: { fa: "هر میز و صندلی را با یک لمس تحویل می دهید.", en: "You can hand over every table and chair with one tap." },
    route: "/handover",
    steps: [
      {
        target: "handover-modes",
        title: { fa: "تحویل، جمع آوری، مشکلات", en: "Deliver, collect, issues" },
        body: { fa: "قبل از نمایشگاه تحویل می دهید، بعد از آن جمع می کنید. «مشکلات» یعنی هر چه گم یا خراب شده.", en: "Before the show you deliver, after it you collect. Issues is anything missing or broken." },
      },
      {
        target: "handover-crew",
        title: { fa: "چه کسانی با شما هستند", en: "Who is with you" },
        body: { fa: "اگر دو یا سه نفرید، همه را انتخاب کنید. هر تحویل به نام همه ثبت می شود و در کارنامه همه می آید.", en: "If you are two or three, pick everyone. Each delivery is saved in all your names and counts for all of you." },
      },
      {
        target: "handover-list",
        title: { fa: "غرفه به غرفه", en: "Booth by booth" },
        body: { fa: "هر قلم را که گذاشتید یک لمس بزنید، یا «تحویل همه». کم یا خراب بود؟ همان جا علامت خطر را بزنید.", en: "Tap each item as you place it, or Deliver all. Missing or broken? Tap the warning sign right there." },
      },
    ],
    quiz: [
      {
        ask: { fa: "کی «تحویل» را می زنید؟", en: "When do you tap Deliver?" },
        options: [
          { fa: "شب، از روی حافظه", en: "In the evening, from memory" },
          { fa: "همان لحظه که قلم را در غرفه گذاشتم", en: "The moment the item is in the booth" },
          { fa: "قبل از بار زدن", en: "Before loading the truck" },
        ],
        answer: 1,
        why: { fa: "روز و ساعت خودش ثبت می شود، پس همان لحظه بزنید.", en: "The day and time are saved by themselves, so tap it right then." },
      },
      {
        ask: { fa: "یک صندلی شکسته است. چه می کنید؟", en: "A chair is broken. What do you do?" },
        options: [
          { fa: "تحویل می دهم و چیزی نمی گویم", en: "Deliver it and say nothing" },
          { fa: "برش می گردانم و ثبت نمی کنم", en: "Take it back and record nothing" },
          { fa: "مشکل را روی همان قلم ثبت می کنم", en: "Raise a problem on that item" },
        ],
        answer: 2,
        why: { fa: "ثبت مشکل امتیاز دارد، نه جریمه. زودتر درست می شود.", en: "Raising a problem earns credit, not blame. It gets fixed sooner." },
      },
    ],
    practice: {
      title: { fa: "یک غرفه را کامل تحویل دهید", en: "Deliver a whole booth" },
      route: "/handover",
      steps: [
        { check: "item-delivered", text: { fa: "یک قلم را با یک لمس تحویل دهید", en: "Deliver one item with a tap" } },
        { check: "booth-delivered", text: { fa: "همه قلم های یک غرفه را تحویل دهید (یا «تحویل همه»)", en: "Deliver everything for one booth (or use Deliver all)" } },
      ],
    },
  },
  {
    key: "equipment",
    section: "ops",
    title: { fa: "تجهیزات و انبار", en: "Store room" },
    gain: { fa: "می دانید چه داریم و چه کم می آید.", en: "You know what we have and what runs short." },
    route: "/equipment",
    steps: [
      {
        target: "equipment-stats",
        title: { fa: "انبار در یک نگاه", en: "The store room at a glance" },
        body: { fa: "کل موجودی، آن چه در غرفه هاست، آن چه آزاد است و کسری. روی هر کدام بزنید تا فقط همان ها را ببینید.", en: "Total stock, what is at booths, what is free, and what is short. Tap one to see only those." },
      },
      {
        target: "equipment-filters",
        title: { fa: "پیدا کردن یک قلم", en: "Finding an item" },
        body: { fa: "نام را بنویسید یا دسته را انتخاب کنید. «رو به اتمام» یعنی به زودی کم می آید.", en: "Type a name or pick a category. Running low means it will soon be short." },
      },
      {
        target: "equipment-list",
        title: { fa: "کم و زیاد کردن موجودی", en: "Changing the stock" },
        body: { fa: "با + و - تعداد را درست کنید. روی خود قلم بزنید تا همه جزئیاتش باز شود.", en: "Correct the count with + and -. Tap the item for all its details." },
      },
    ],
    quiz: [
      {
        ask: { fa: "«کسری» یعنی چه؟", en: "What does Short mean?" },
        options: [
          { fa: "بیشتر از آن چه داریم قول داده ایم", en: "We promised more than we have" },
          { fa: "چیزی در انبار نیست", en: "The store room is empty" },
          { fa: "قیمت پایین است", en: "The price is low" },
        ],
        answer: 0,
        why: { fa: "پس قبل از نمایشگاه باید بخریم یا اجاره کنیم.", en: "So we must buy or rent more before the show." },
      },
      {
        ask: { fa: "ده صندلی تازه خریدیم. چه می کنید؟", en: "We bought ten new chairs. What do you do?" },
        options: [
          { fa: "یک قلم تازه به نام «صندلی نو» می سازم", en: "Make a new item called New chair" },
          { fa: "موجودی همان «صندلی» را ده تا بالا می برم", en: "Raise the count of Chair by ten" },
          { fa: "هیچ", en: "Nothing" },
        ],
        answer: 1,
        why: { fa: "یک چیز، یک قلم. دو قلم با یک نام حساب را به هم می زند.", en: "One thing, one item. Two items with the same name spoil the count." },
      },
    ],
    practice: {
      title: { fa: "انبار را به روز کنید", en: "Update the store room" },
      route: "/equipment",
      steps: [
        { check: "stock-changed", text: { fa: "موجودی یک قلم را عوض کنید", en: "Change the stock of one item" } },
        { check: "item-made", text: { fa: "با «قلم جدید» یک قلم تازه بسازید", en: "Make a new item with New item" } },
      ],
    },
  },
  {
    key: "problems",
    section: "ops",
    title: { fa: "ثبت و حل مشکل", en: "Raising and solving problems" },
    gain: { fa: "هر مشکل را با یک لمس به گوش همه می رسانید.", en: "One tap tells everyone about a problem." },
    route: "/problems",
    steps: [
      {
        target: "problems-filters",
        title: { fa: "باز، مربوط به من، حل شده", en: "Open, mine, solved" },
        body: { fa: "«مربوط به من» یعنی مشکل هایی که حلشان با شماست. هر روز اول این را ببینید.", en: "Mine is what you have to solve. Look here first each day." },
      },
      {
        target: "problems-list",
        title: { fa: "برداشتن و حل کردن", en: "Taking and solving" },
        body: { fa: "«با من» را بزنید تا همه بدانند شما دنبالش هستید. وقتی درست شد «حل شد» را بزنید؛ غرفه از قرمز درمی آید.", en: "Tap I'll take it so everyone knows. When it's fixed, tap Solved and the booth stops being red." },
      },
      {
        title: { fa: "مشکل را از کجا ثبت کنم؟", en: "Where do I raise one?" },
        body: { fa: "در پرونده غرفه، صفحه تحویل و پرونده شرکت علامت خطر هست. یک لمس کافی است؛ توضیح را اگر خواستید بنویسید.", en: "There's a warning sign in the booth's file, on the handover page and in the company's file. One tap is enough; add a note if you like." },
      },
    ],
    quiz: [
      {
        ask: { fa: "مشکلی دیدید که کار شما نیست. چه می کنید؟", en: "You see a problem that isn't your job. What do you do?" },
        options: [
          { fa: "رد می شوم", en: "Walk past" },
          { fa: "ثبتش می کنم تا کسی که باید ببیند", en: "Raise it so the right person sees it" },
          { fa: "بعدا شاید گفتم", en: "Maybe mention it later" },
        ],
        answer: 1,
        why: { fa: "یک لمس است و به مسئول همان غرفه خبر می رود.", en: "It's one tap, and the booth's lead is told." },
      },
      {
        ask: { fa: "کی «حل شد» را می زنید؟", en: "When do you tap Solved?" },
        options: [
          { fa: "وقتی قول دادم درستش کنم", en: "When I promised to fix it" },
          { fa: "وقتی واقعا درست شد", en: "When it is really fixed" },
          { fa: "آخر ماه", en: "At the end of the month" },
        ],
        answer: 1,
        why: { fa: "با «حل شد» به کسی که مشکل را ثبت کرده خبر می رود.", en: "Solved tells the person who raised it." },
      },
    ],
    practice: {
      title: { fa: "یک مشکل ثبت و یکی حل کنید", en: "Raise one problem and solve one" },
      route: "/problems",
      steps: [
        { check: "problem-solved", text: { fa: "روی یکی از مشکل ها «حل شد» را بزنید", en: "Tap Solved on one of the problems" } },
        { check: "problem-raised", text: { fa: "به «تحویل» یا «نقشه» بروید و با علامت خطر یک مشکل ثبت کنید", en: "Go to Handover or the map and raise one with the warning sign" } },
      ],
    },
  },
  {
    key: "upcoming",
    section: "ops",
    title: { fa: "کارهای پیش رو", en: "What is coming up" },
    gain: { fa: "همه تاریخ ها را یک جا می بینید.", en: "You see every date in one place." },
    route: "/upcoming",
    steps: [
      {
        target: "upcoming-season",
        title: { fa: "فصل پیش رو", en: "The season ahead" },
        body: { fa: "هر نوار یک نمایشگاه است: غرفه سازی، برگزاری و تخلیه. می بینید کجا دو کار روی هم می افتد.", en: "Each bar is an exhibition: build-up, show and strike. You see where two overlap." },
      },
      {
        target: "upcoming-filters",
        title: { fa: "چند روز و کار چه کسی", en: "How many days, whose work" },
        body: { fa: "۷، ۳۰ یا ۹۰ روز را انتخاب کنید و با «فقط من» فقط کارهای خودتان را ببینید.", en: "Pick 7, 30 or 90 days, and Just me to see only your own work." },
      },
      {
        target: "upcoming-calendar",
        title: { fa: "تقویم گوشی", en: "Your phone's calendar" },
        body: { fa: "با این دکمه همین تاریخ ها به تقویم گوشی شما می روند.", en: "This button puts these dates in your phone's calendar." },
      },
    ],
    quiz: [
      {
        ask: { fa: "می خواهید بدانید هفته بعد چه کارهایی با شماست. چه می کنید؟", en: "You want to see what is yours next week. What do you do?" },
        options: [
          { fa: "«۷ روز» و «فقط من» را می زنم", en: "Pick 7 days and Just me" },
          { fa: "از همه می پرسم", en: "Ask everyone" },
          { fa: "همه صفحه ها را می گردم", en: "Look through every page" },
        ],
        answer: 0,
        why: { fa: "کار، پیگیری، تحویل و سررسیدها همه در همین فهرست است.", en: "Tasks, follow-ups, handovers and due dates are all in this list." },
      },
      {
        ask: { fa: "دو نمایشگاه در یک هفته غرفه سازی دارند. از کجا زودتر می فهمید؟", en: "Two exhibitions build up in the same week. Where do you see it early?" },
        options: [
          { fa: "از گفتگو", en: "Chat" },
          { fa: "از «فصل پیش رو»", en: "The season ahead" },
          { fa: "از انبار", en: "The store room" },
        ],
        answer: 1,
        why: { fa: "نوارها روی هم می افتند و وقت دارید نیرو جور کنید.", en: "The bars overlap, and you still have time to find people." },
      },
    ],
  },
  {
    key: "exhibitions",
    section: "ops",
    title: { fa: "همه نمایشگاه ها", en: "All exhibitions" },
    gain: { fa: "هر نمایشگاه قدیمی یا تازه را باز می کنید.", en: "You can open any exhibition, old or new." },
    route: "/exhibitions",
    steps: [
      {
        target: "exhibitions-filters",
        title: { fa: "پیش رو یا برگزار شده", en: "Ahead or held" },
        body: { fa: "نمایشگاه ها سال به سال چیده شده اند. نام، شهر یا سال را بنویسید تا زود پیدا شود.", en: "Exhibitions are listed year by year. Type a name, city or year to find one fast." },
      },
      {
        target: "exhibitions-list",
        title: { fa: "نقشه های کوچک", en: "Small maps" },
        body: { fa: "هر کارت نقشه سالن های خودش را دارد. روی نقشه بزنید تا همان سالن باز شود.", en: "Each card has its own hall maps. Tap a map to open that hall." },
      },
    ],
    quiz: [
      {
        ask: { fa: "می خواهید ببینید پارسال یک شرکت کدام غرفه را داشت. از کجا شروع می کنید؟", en: "You want to see which booth a company had last year. Where do you start?" },
        options: [
          { fa: "همه نمایشگاه ها، سال پارسال", en: "All exhibitions, last year" },
          { fa: "حسابداری", en: "Accounting" },
          { fa: "نصب اپ", en: "Install the app" },
        ],
        answer: 0,
        why: { fa: "نمایشگاه های برگزار شده با نقشه و شرکت هایشان این جا مانده اند.", en: "Past exhibitions are kept here with their maps and companies." },
      },
      {
        ask: { fa: "نمایشگاه قدیمی را باز کردید و کارتان تمام شد. یادتان باشد که؟", en: "You opened an old exhibition and finished. What should you remember?" },
        options: [
          { fa: "گوشی را خاموش کنم", en: "Switch the phone off" },
          { fa: "دوباره نمایشگاه فعلی را انتخاب کنم", en: "Switch back to the current exhibition" },
          { fa: "چیزی لازم نیست", en: "Nothing" },
        ],
        answer: 1,
        why: { fa: "وگرنه کار بعدی را روی نمایشگاه قدیمی ثبت می کنید.", en: "Otherwise your next entry lands on the old one." },
      },
    ],
  },
  /* ------------------------------------------------------------- Sales */
  {
    key: "crm",
    section: "sales",
    title: { fa: "شرکت ها", en: "Companies" },
    gain: { fa: "هر شرکتی را پیدا یا ثبت می کنید.", en: "You can find or add any company." },
    route: "/crm",
    steps: [
      {
        target: "crm-filters",
        title: { fa: "پیدا کردن شرکت", en: "Finding a company" },
        body: { fa: "نام، تلفن، شهر یا کار شرکت را بنویسید. با دکمه ها فقط شرکت های این نمایشگاه یا بدهکارها را ببینید.", en: "Type a name, phone, city or trade. Use the buttons to see only this exhibition's companies, or those who owe money." },
      },
      {
        target: "crm-list",
        title: { fa: "پرونده هر شرکت", en: "Each company's file" },
        body: { fa: "روی نام بزنید: آدم ها، تماس ها، غرفه ها و حسابش همه یک جاست. دکمه تلفن، مستقیم زنگ می زند.", en: "Tap the name for its people, calls, booths and money. The phone button calls straight away." },
      },
      {
        target: "crm-new",
        title: { fa: "شرکت جدید", en: "New company" },
        body: { fa: "اول جستجو کنید، بعد اگر نبود بسازید. اگر نامی شبیه آن باشد خود سامانه هشدار می دهد.", en: "Search first, then add it if it isn't there. You're warned about similar names." },
      },
    ],
    quiz: [
      {
        ask: { fa: "قبل از ساختن شرکت تازه چه می کنید؟", en: "What do you do before adding a company?" },
        options: [
          { fa: "مستقیم می سازم", en: "Just add it" },
          { fa: "اول نامش را جستجو می کنم", en: "Search its name first" },
          { fa: "نامش را به انگلیسی می نویسم", en: "Write it in English" },
        ],
        answer: 1,
        why: { fa: "شرکت های زیادی از قبل ثبت شده اند؛ دو پرونده برای یک شرکت دردسر می شود.", en: "Many companies are already there; two files for one company cause trouble." },
      },
      {
        ask: { fa: "می خواهید فقط بدهکارهای این نمایشگاه را ببینید. چه می کنید؟", en: "You want only those who owe money. What do you do?" },
        options: [
          { fa: "دکمه «بدهکارها» را می زنم", en: "Tap Owes money" },
          { fa: "یکی یکی باز می کنم", en: "Open them one by one" },
          { fa: "نمی شود", en: "It can't be done" },
        ],
        answer: 0,
        why: { fa: "همه صفحه ها از همین دکمه ها برای کوتاه کردن فهرست دارند.", en: "Every list has buttons like this to shorten it." },
      },
    ],
    practice: {
      title: { fa: "یک شرکت تازه ثبت کنید", en: "Add a company" },
      route: "/crm",
      steps: [{ check: "company-made", text: { fa: "«شرکت جدید» را بزنید، نامی بنویسید و ذخیره کنید", en: "Tap New company, type a name and save" } }],
    },
  },
  {
    key: "company",
    section: "sales",
    title: { fa: "ثبت تماس و پیگیری", en: "Calls and follow-ups" },
    gain: { fa: "هیچ قول و تماسی فراموش نمی شود.", en: "No promise or call is forgotten." },
    route: "/crm",
    record: "company",
    steps: [
      {
        target: "company-actions",
        title: { fa: "بعد از هر تماس، ثبتش کنید", en: "After each call, log it" },
        body: { fa: "در یک خط بنویسید چه گفتند و روز تماس بعدی را بگذارید. همان روز خودش یادتان می آورد.", en: "One line on what they said, and the day to call again. It reminds you on that day." },
      },
      {
        target: "company-deals",
        title: { fa: "فروش در هر نمایشگاه", en: "Sales per exhibition" },
        body: { fa: "این شرکت در هر نمایشگاه کدام غرفه را داشته و چقدر مانده دارد.", en: "Which booth it had in each exhibition and how much is still owed." },
      },
      {
        target: "company-timeline",
        title: { fa: "تاریخچه", en: "History" },
        body: { fa: "همه حرف ها به ترتیب زمان. قبل از زنگ زدن سه خط آخر را بخوانید تا مشتری مجبور نشود دوباره توضیح دهد.", en: "Everything said, in order. Read the last three lines before you call, so the client doesn't have to repeat themselves." },
      },
    ],
    quiz: [
      {
        ask: { fa: "مشتری گفت «شنبه زنگ بزن». چه می کنید؟", en: "The client says “call me on Saturday”. What do you do?" },
        options: [
          { fa: "یادم می ماند", en: "I'll remember" },
          { fa: "تماس را ثبت می کنم و پیگیری را روز شنبه می گذارم", en: "Log the call and set the follow-up to Saturday" },
          { fa: "روی دستم می نویسم", en: "Write it on my hand" },
        ],
        answer: 1,
        why: { fa: "شنبه نامش در «امروز پیگیری کنید» می آید، حتی اگر شما نباشید.", en: "On Saturday it shows under Follow up today, even if you are away." },
      },
      {
        ask: { fa: "قبل از زنگ زدن به یک مشتری قدیمی چه می خوانید؟", en: "What do you read before calling an old client?" },
        options: [
          { fa: "تاریخچه پرونده اش", en: "The history in its file" },
          { fa: "هیچ", en: "Nothing" },
          { fa: "فقط شماره تلفن", en: "Only the phone number" },
        ],
        answer: 0,
        why: { fa: "شاید همکارتان دیروز با او حرف زده باشد.", en: "A colleague may have talked to them yesterday." },
      },
    ],
    practice: {
      title: { fa: "یک تماس با پیگیری ثبت کنید", en: "Log a call with a follow-up" },
      route: "/crm",
      steps: [
        { check: "call-logged", text: { fa: "یک شرکت را باز کنید و یک تماس ثبت کنید", en: "Open a company and log a call" } },
        { check: "follow-up-set", text: { fa: "در همان تماس یا یک تماس دیگر، تاریخ پیگیری بعدی را هم بگذارید", en: "In that call or another one, set the next follow-up date too" } },
      ],
    },
  },
  {
    key: "pipeline",
    section: "sales",
    title: { fa: "مراحل فروش", en: "Sales pipeline" },
    gain: { fa: "می دانید هر مشتری در کدام قدم است.", en: "You know which step each client is at." },
    route: "/crm/pipeline",
    steps: [
      {
        target: "pipeline-board",
        title: { fa: "هر ستون یک قدم", en: "Each column is a step" },
        body: { fa: "از «سرنخ» تا «قطعی». کارت شرکت را بکشید و در قدم بعد رها کنید. در گوشی مرحله را از روی خود کارت عوض کنید.", en: "From lead to won. Drag a company's card to the next step. On a phone, change the step on the card itself." },
      },
      {
        target: "pipeline-view",
        title: { fa: "پیگیری ها", en: "Follow-ups" },
        body: { fa: "فهرست کسانی که امروز باید به آنها زنگ بزنید یا دیر شده است.", en: "Everyone you have to call today, or should have called already." },
      },
    ],
    quiz: [
      {
        ask: { fa: "مشتری قیمت را گرفته و چانه می زند. کارتش کجا باید باشد؟", en: "The client has the price and is bargaining. Where does the card go?" },
        options: [
          { fa: "سرنخ", en: "Lead" },
          { fa: "مذاکره", en: "Negotiation" },
          { fa: "از دست رفته", en: "Lost" },
        ],
        answer: 1,
        why: { fa: "وقتی کارت ها جای درست باشند، مدیر می فهمد کجا کمک لازم است.", en: "When cards are in the right place, managers see where help is needed." },
      },
      {
        ask: { fa: "صبح اول کدام را باز می کنید؟", en: "What do you open first in the morning?" },
        options: [
          { fa: "پیگیری ها", en: "Follow-ups" },
          { fa: "تنظیمات", en: "Settings" },
          { fa: "ستون «از دست رفته»", en: "The Lost column" },
        ],
        answer: 0,
        why: { fa: "اول قول های امروز، بعد مشتری تازه.", en: "Today's promises first, then new clients." },
      },
    ],
    practice: {
      title: { fa: "یک مشتری را جلو ببرید", en: "Move a client forward" },
      route: "/crm/pipeline",
      steps: [{ check: "stage-moved", text: { fa: "مرحله یکی از شرکت ها را عوض کنید", en: "Change the step of one company" } }],
    },
  },
  {
    key: "contracts",
    section: "sales",
    title: { fa: "قراردادها", en: "Contracts" },
    gain: { fa: "قرارداد غرفه را آماده چاپ و امضا می کنید.", en: "You can get a booth contract ready to print and sign." },
    route: "/contracts",
    steps: [
      {
        target: "contracts-filter",
        title: { fa: "امضا نشده ها", en: "Those to sign" },
        body: { fa: "هر شرکتی که غرفه دارد این جا یک قرارداد آماده دارد. از «امضا نشده» شروع کنید.", en: "Every company with a booth has a contract ready here. Start with To sign." },
      },
      {
        target: "contracts-list",
        title: { fa: "باز کنید، بخوانید، چاپ کنید", en: "Open, read, print" },
        body: { fa: "غرفه، متراژ و مبلغ خودش پر شده. قسط ها را بنویسید، یک بار کامل بخوانید و چاپ کنید.", en: "Booth, area and amount are filled in. Add the instalments, read it once in full and print it." },
      },
      {
        title: { fa: "بعد از امضا", en: "After signing" },
        body: { fa: "«امضا شد» را بزنید. غرفه روی نقشه قرارداد می شود و در پرونده شرکت هم ثبت می شود.", en: "Tap Mark as signed. The booth turns to contracted on the map, and it's noted in the company's file." },
      },
    ],
    quiz: [
      {
        ask: { fa: "کی «امضا شد» را می زنید؟", en: "When do you tap Mark as signed?" },
        options: [
          { fa: "وقتی مشتری گفت امضا می کنم", en: "When the client says they will sign" },
          { fa: "وقتی برگه امضا شده دستم رسید", en: "When I have the signed paper" },
          { fa: "وقتی چاپ کردم", en: "When I printed it" },
        ],
        answer: 1,
        why: { fa: "با این دکمه غرفه برای همه فروخته حساب می شود.", en: "This button makes the booth sold for everyone." },
      },
      {
        ask: { fa: "مبلغ قرارداد اشتباه است. از کجا درستش می کنید؟", en: "The amount is wrong. Where do you fix it?" },
        options: [
          { fa: "با خودکار روی کاغذ", en: "By pen on the paper" },
          { fa: "قیمت غرفه را درست می کنم تا قرارداد هم درست شود", en: "Fix the booth's price and the contract follows" },
          { fa: "مهم نیست", en: "It doesn't matter" },
        ],
        answer: 1,
        why: { fa: "قرارداد از روی غرفه و فاکتور ساخته می شود، پس اصلش را درست کنید.", en: "The contract is made from the booth and its invoices, so fix the source." },
      },
    ],
    practice: {
      title: { fa: "یک قرارداد را امضا شده کنید", en: "Mark a contract as signed" },
      route: "/contracts",
      steps: [{ check: "contract-signed", text: { fa: "یک قرارداد امضا نشده را باز کنید و «امضا شد» را بزنید", en: "Open one that isn't signed and tap Mark as signed" } }],
    },
  },
  {
    key: "website",
    section: "sales",
    title: { fa: "درخواست های سایت", en: "Website requests" },
    gain: { fa: "هیچ مشتری سایت بی جواب نمی ماند.", en: "No website visitor is left without an answer." },
    route: "/website",
    steps: [
      {
        target: "website-tabs",
        title: { fa: "برگه ها", en: "The tabs" },
        body: { fa: "«درخواست ها» فرم هایی است که مردم در سایت پر کرده اند. «صفحه اول و بخش ها»، «عکس و فیلم»، «خبرها» و «نمایشگاه ها» همان چیزی است که روی سایت دیده می شود.", en: "Requests are forms people filled in on the website. Home page, Media, News and Exhibitions are what the website shows." },
      },
      {
        target: "website-body",
        title: { fa: "جواب دادن", en: "Answering" },
        body: { fa: "درخواست را باز کنید، خودتان را مسئولش بگذارید، زنگ بزنید و بعد «تماس گرفته شد» را بزنید. نقطه قرمز یعنی هنوز کسی جواب نداده.", en: "Open a request, take it, call them, then mark it as contacted. A red dot means nobody has answered yet." },
      },
    ],
    quiz: [
      {
        ask: { fa: "درخواست تازه ای از سایت آمده. تا کی زنگ می زنید؟", en: "A new request came in. How soon do you call?" },
        options: [
          { fa: "همان روز", en: "The same day" },
          { fa: "هفته بعد", en: "Next week" },
          { fa: "وقتی دوباره پیام داد", en: "When they write again" },
        ],
        answer: 0,
        why: { fa: "کسی که فرم پر کرده همین حالا آماده خرید است.", en: "Someone who filled in a form is ready to buy right now." },
      },
      {
        ask: { fa: "زنگ زدید و حرف زدید. بعد چه؟", en: "You called and talked. What next?" },
        options: [
          { fa: "هیچ", en: "Nothing" },
          { fa: "درخواست را پاک می کنم", en: "Delete the request" },
          { fa: "وضعیت را «تماس گرفته شد» می کنم", en: "Mark it as contacted" },
        ],
        answer: 2,
        why: { fa: "تا همکار دیگری دوباره به همان نفر زنگ نزند.", en: "So nobody calls the same person twice." },
      },
    ],
    practice: {
      title: { fa: "به یک درخواست جواب دهید", en: "Answer a request" },
      route: "/website",
      steps: [{ check: "request-answered", text: { fa: "یک درخواست تازه را باز کنید و وضعیتش را «تماس گرفته شد» کنید", en: "Open a new request and mark it as contacted" } }],
    },
  },
  {
    key: "site-content",
    section: "sales",
    title: { fa: "متن، عکس و فیلم سایت", en: "The website's texts, pictures and films" },
    gain: { fa: "سایت را بدون برنامه نویس به روز نگه می دارید.", en: "You keep the website up to date without a programmer." },
    route: "/website?tab=content",
    steps: [
      {
        target: "content-status",
        title: { fa: "پیش نویس، پیش نمایش، انتشار", en: "Draft, preview, publish" },
        body: { fa: "هر تغییر اول پیش نویس است و مردم آن را نمی بینند. «پیش نمایش» سایت را با تغییرها نشان می دهد و «انتشار همه» آن را برای همه روی سایت می برد.", en: "Every change starts as a draft that visitors don't see. Preview shows the site with your changes, and Publish all puts them on the website for everyone." },
      },
      {
        target: "content-sections",
        title: { fa: "بخش های صفحه اول", en: "Home page sections" },
        body: { fa: "با پیکان ها ترتیب را عوض کنید، با چشم بخشی را پنهان کنید و با مداد متن ها را به فارسی و انگلیسی بنویسید. «افزودن بخش» متن و عکس، فیلم، گالری، خط زمانی، عدد یا دعوت به ثبت نام اضافه می کند.", en: "Use the arrows to change the order, the eye to hide a section and the pencil to write its texts in Persian and English. Add a section adds text and picture, film, gallery, timeline, figures or a call to register." },
      },
      {
        target: "website-tabs",
        title: { fa: "عکس و فیلم", en: "Media" },
        body: { fa: "در برگه «عکس و فیلم» پرونده ها را یک بار بارگذاری کنید و برای هر کدام شرح کوتاه بنویسید؛ بعد در هر بخش از همین جا انتخابشان کنید.", en: "Upload files once under Media and give each a short description; then choose them from there in any section." },
      },
    ],
    quiz: [
      {
        ask: { fa: "متن خدمات را عوض کردید و «ذخیره پیش نویس» زدید. مردم چه می بینند؟", en: "You changed the services text and saved a draft. What do visitors see?" },
        options: [
          { fa: "متن تازه را", en: "The new text" },
          { fa: "همان متن قبلی را، تا وقتی منتشر شود", en: "The old text, until it is published" },
          { fa: "صفحه خالی", en: "An empty page" },
        ],
        answer: 1,
        why: { fa: "پیش نویس فقط برای همکاران است؛ با انتشار روی سایت می رود و نسخه قبلی هم نگه داشته می شود.", en: "A draft is for colleagues only; publishing puts it on the website, and the earlier version is kept." },
      },
      {
        ask: { fa: "متن فارسی را نوشتید ولی انگلیسی خالی است. چه کنید؟", en: "You wrote the Persian text but the English one is empty. What do you do?" },
        options: [
          { fa: "همان متن را به انگلیسی هم بنویسم", en: "Write the same in English too" },
          { fa: "مهم نیست", en: "It doesn't matter" },
          { fa: "متن فارسی را پاک کنم", en: "Delete the Persian text" },
        ],
        answer: 0,
        why: { fa: "صفحه انگلیسی باید همان چیزها را بگوید؛ وگرنه متن فارسی در آن دیده می شود.", en: "The English page must say the same things; otherwise it shows the Persian text." },
      },
    ],
  },
  /* ------------------------------------------------------------- Money */
  {
    key: "accounting",
    section: "money",
    need: "finance",
    title: { fa: "مطالبات و دریافتی", en: "Money owed and received" },
    gain: { fa: "می دانید چه کسی چقدر بدهکار است.", en: "You know who owes what." },
    route: "/accounting",
    steps: [
      {
        target: "acc-kpis",
        title: { fa: "پول نمایشگاه در یک نگاه", en: "The money at a glance" },
        body: { fa: "فاکتور شده، دریافت شده، مانده و سررسید گذشته. همه به پول همین نمایشگاه.", en: "Invoiced, received, still owed and overdue, in this exhibition's currency." },
      },
      {
        target: "acc-ageing",
        title: { fa: "بدهی چند روز مانده؟", en: "How old is each debt?" },
        body: { fa: "هر رنگ یک سن بدهی است. از قدیمی ترین و بزرگ ترین شروع کنید.", en: "Each colour is an age. Start with the oldest and biggest." },
      },
      {
        target: "acc-tabs",
        title: { fa: "برگه ها", en: "The tabs" },
        body: { fa: "مطالبات، فاکتورها، دریافتی ها، چک ها، هزینه ها و سود. دکمه «ثبت دریافتی» بالای صفحه است.", en: "Receivables, invoices, payments, cheques, costs and profit. Record payment is at the top." },
      },
    ],
    quiz: [
      {
        ask: { fa: "یک دریافتی را اشتباه ثبت کردید. چه می کنید؟", en: "You recorded a payment wrongly. What do you do?" },
        options: [
          { fa: "یک دریافتی منفی ثبت می کنم", en: "Record a negative payment" },
          { fa: "آن را با نوشتن دلیل باطل می کنم", en: "Void it and say why" },
          { fa: "رهایش می کنم", en: "Leave it" },
        ],
        answer: 1,
        why: { fa: "دریافتی پاک نمی شود، باطل می شود تا حساب همیشه قابل پیگیری باشد.", en: "Payments are voided, never deleted, so the books can always be checked." },
      },
      {
        ask: { fa: "اول سراغ کدام بدهکار می روید؟", en: "Which debtor do you chase first?" },
        options: [
          { fa: "بزرگ ترین و قدیمی ترین", en: "The biggest and oldest" },
          { fa: "تازه ترین", en: "The newest" },
          { fa: "کسی که مهربان تر است", en: "The friendliest" },
        ],
        answer: 0,
        why: { fa: "هر چه بدهی قدیمی تر شود، گرفتنش سخت تر است.", en: "The older a debt gets, the harder it is to collect." },
      },
    ],
    practice: {
      title: { fa: "یک دریافتی ثبت کنید", en: "Record a payment" },
      route: "/accounting",
      steps: [{ check: "payment-recorded", text: { fa: "«ثبت دریافتی» را بزنید، شرکت و مبلغ را وارد کنید و ذخیره کنید", en: "Tap Record payment, enter a company and amount, and save" } }],
    },
  },
  {
    key: "invoice",
    section: "money",
    need: "finance",
    title: { fa: "ساختن فاکتور", en: "Making an invoice" },
    gain: { fa: "فاکتور درست و شماره دار صادر می کنید.", en: "You can issue a correct, numbered invoice." },
    route: "/accounting/invoices",
    record: "invoice",
    steps: [
      {
        target: "invoice-lines",
        title: { fa: "ردیف های فاکتور", en: "Invoice lines" },
        body: { fa: "هر خدمت یک ردیف: فضا، غرفه سازی، تجهیزات. تعداد و قیمت را بنویسید؛ جمع و مالیات خودش حساب می شود.", en: "One line per service: space, building, equipment. Enter quantity and price; totals and VAT are worked out." },
      },
      {
        target: "invoice-status",
        title: { fa: "پیش نویس، صادر شده، ثبت شده", en: "Draft, issued, filed" },
        body: { fa: "تا پیش نویس است هر چه خواستید عوض کنید. با صدور، شماره می گیرد. «ثبت در سامانه» یعنی به سامانه مالیات هم فرستاده اید.", en: "Change anything while it's a draft. Issuing gives it a number. Filed means you also sent it to the tax system." },
      },
    ],
    quiz: [
      {
        ask: { fa: "فاکتور صادر شده اشتباه دارد. چه می کنید؟", en: "An issued invoice has a mistake. What do you do?" },
        options: [
          { fa: "آن را به پیش نویس برمی گردانم یا باطل می کنم", en: "Move it back to draft, or cancel it" },
          { fa: "با مشتری حرف می زنم و کاری نمی کنم", en: "Just tell the client" },
          { fa: "یک فاکتور دوم هم می فرستم", en: "Send a second invoice as well" },
        ],
        answer: 0,
        why: { fa: "دو فاکتور برای یک کار، بدهی مشتری را دو برابر نشان می دهد.", en: "Two invoices for one job double what the client seems to owe." },
      },
      {
        ask: { fa: "مالیات را چه کسی حساب می کند؟", en: "Who works out the VAT?" },
        options: [
          { fa: "من با ماشین حساب", en: "Me, with a calculator" },
          { fa: "خود سامانه", en: "The portal" },
          { fa: "مشتری", en: "The client" },
        ],
        answer: 1,
        why: { fa: "شما فقط قیمت بدون مالیات را بنویسید.", en: "You only enter the price before VAT." },
      },
    ],
    practice: {
      title: { fa: "یک فاکتور بسازید و صادر کنید", en: "Make and issue an invoice" },
      route: "/accounting",
      steps: [
        { check: "invoice-made", text: { fa: "«فاکتور جدید» را بزنید، شرکت را انتخاب کنید و «ساخت پیش نویس» را بزنید", en: "Tap New invoice, choose a company and tap Create draft" } },
        { check: "invoice-issued", text: { fa: "در همان فاکتور «صدور و شماره گذاری» را بزنید", en: "On that invoice, tap Issue and number" } },
      ],
    },
  },
  {
    key: "books",
    section: "money",
    need: "finance",
    title: { fa: "چک، هزینه و سود", en: "Cheques, costs and profit" },
    gain: { fa: "سود واقعی هر نمایشگاه را می بینید.", en: "You see what an exhibition really earned." },
    route: "/accounting?tab=cheques",
    steps: [
      {
        target: "acc-tabs",
        title: { fa: "چک ها", en: "Cheques" },
        body: { fa: "همه چک ها به ترتیب تاریخ. چند روز قبل از سررسید با مشتری هماهنگ کنید.", en: "Every cheque in date order. Talk to the client a few days before it is due." },
      },
      {
        target: "acc-tabs",
        title: { fa: "هزینه ها", en: "Costs" },
        body: { fa: "اجاره سالن، ساخت، حمل و هر خرج دیگر را همان روز ثبت کنید، با نام کسی که پول گرفته.", en: "Hall rent, building, transport and every other cost: record it the same day, with who was paid." },
      },
      {
        target: "acc-tabs",
        title: { fa: "سود و گزارش", en: "Profit and report" },
        body: { fa: "درآمد منهای هزینه. اگر هزینه ای ثبت نشده باشد، سود بیشتر از واقعیت نشان داده می شود.", en: "Income minus costs. A cost that isn't recorded makes the profit look bigger than it is." },
      },
    ],
    quiz: [
      {
        ask: { fa: "سود نمایشگاه عجیب زیاد است. اول چه را نگاه می کنید؟", en: "The profit looks too good. What do you check first?" },
        options: [
          { fa: "رنگ صفحه را", en: "The colour of the page" },
          { fa: "هزینه هایی که ثبت نشده اند", en: "Costs that were not recorded" },
          { fa: "هیچ", en: "Nothing" },
        ],
        answer: 1,
        why: { fa: "سود فقط به اندازه هزینه های ثبت شده درست است.", en: "Profit is only as right as the costs on record." },
      },
      {
        ask: { fa: "کرایه کامیون را نقد دادید. کی ثبت می کنید؟", en: "You paid the truck in cash. When do you record it?" },
        options: [
          { fa: "همان روز", en: "The same day" },
          { fa: "آخر سال", en: "At the end of the year" },
          { fa: "اگر کسی پرسید", en: "If someone asks" },
        ],
        answer: 0,
        why: { fa: "خرج نقدی زودتر از همه فراموش می شود.", en: "Cash costs are the first to be forgotten." },
      },
    ],
    practice: {
      title: { fa: "یک هزینه ثبت کنید", en: "Record a cost" },
      route: "/accounting?tab=costs",
      steps: [{ check: "cost-added", text: { fa: "یک هزینه تازه با عنوان و مبلغ ثبت کنید", en: "Add a cost with a title and amount" } }],
    },
  },
  /* -------------------------------------------------------------- Lead */
  {
    key: "overview",
    section: "lead",
    need: "manage",
    title: { fa: "نمای کلی و سپردن کار", en: "Overview and giving work" },
    gain: { fa: "در یک دقیقه وضع نمایشگاه را می بینید و کار می سپارید.", en: "See the state of the show in a minute and hand out work." },
    route: "?view=overview",
    steps: [
      {
        target: "overview-phase",
        title: { fa: "کجای راه هستیم", en: "Where we are" },
        body: { fa: "فروش، غرفه سازی، برگزاری و جمع آوری. بخش طلایی یعنی حالا.", en: "Sales, build-up, show, teardown. The gold part is now." },
      },
      {
        target: "team-today",
        title: { fa: "چه کسی چه کاری دارد", en: "Who has what" },
        body: { fa: "کسی که کاری ندارد اول می آید. روی علامت کنار نامش بزنید و کار بسپارید؛ به چند نفر با هم هم می شود.", en: "Whoever has no work comes first. Tap the sign by their name to give them a task, or give it to several people at once." },
      },
    ],
    quiz: [
      {
        ask: { fa: "یک کار برای سه نفر است. چه می کنید؟", en: "One job is for three people. What do you do?" },
        options: [
          { fa: "سه بار از اول می نویسم", en: "Write it three times" },
          { fa: "در «سپردن کار» هر سه را انتخاب می کنم", en: "Pick all three in Give work" },
          { fa: "فقط به یکی می گویم", en: "Tell only one" },
        ],
        answer: 1,
        why: { fa: "برای هر نفر کار جدا ساخته می شود و پیشرفت هر کدام معلوم است.", en: "Each person gets their own task, so you see each one's progress." },
      },
      {
        ask: { fa: "چه چیزی کار سپرده شده را روشن می کند؟", en: "What makes a task clear?" },
        options: [
          { fa: "عنوان کوتاه، مهلت و غرفه یا شرکت مربوط", en: "A short title, a deadline and the booth or company" },
          { fa: "فقط کلمه «فوری»", en: "Just the word urgent" },
          { fa: "یک متن خیلی بلند", en: "A very long text" },
        ],
        answer: 0,
        why: { fa: "کار بدون مهلت در کارنامه هم به حساب خوش قولی نمی آید.", en: "A task without a deadline can't count as on time in anyone's record." },
      },
    ],
    practice: {
      title: { fa: "به یک همکار کار بسپارید", en: "Give a colleague some work" },
      route: "?view=overview",
      steps: [{ check: "task-given", text: { fa: "در «چه کسی چه کاری دارد» به یک همکار کاری با مهلت بسپارید", en: "Under Who has what, give a colleague a task with a deadline" } }],
    },
  },
  {
    key: "team",
    section: "lead",
    need: "manage",
    title: { fa: "تیم و دسترسی ها", en: "Team and access" },
    gain: { fa: "می دانید هر کس چه می بیند و چه می تواند بکند.", en: "You know what each person can see and do." },
    route: "/team",
    steps: [
      {
        target: "team-tabs",
        title: { fa: "کارکنان، تیم ها، نقش ها", en: "People, teams, roles" },
        body: { fa: "«کارکنان» همه افراد است، «تیم ها» گروه های کاری، و «نقش ها و دسترسی» می گوید هر نقش چه اجازه ای دارد.", en: "People lists everyone, Teams are work groups, and Roles and access says what each role may do." },
      },
      {
        target: "team-body",
        title: { fa: "پرونده هر همکار", en: "Each colleague's file" },
        body: { fa: "روی نام بزنید: راه تماس، کارها، آموزش ها و کارنامه اش را می بینید.", en: "Tap a name for their contact details, work, lessons and record." },
      },
    ],
    quiz: [
      {
        ask: { fa: "کارشناسی باید فاکتور بزند ولی نمی تواند. چرا؟", en: "A member must make invoices but can't. Why?" },
        options: [
          { fa: "گوشی اش قدیمی است", en: "Their phone is old" },
          { fa: "در واحد فروش یا مالی نیست", en: "They aren't in Sales or Finance" },
          { fa: "نمایشگاه تمام شده", en: "The show is over" },
        ],
        answer: 1,
        why: { fa: "کارشناس فقط با واحد فروش یا مالی به حسابداری دسترسی دارد.", en: "Members only reach accounting when they're in Sales or Finance." },
      },
      {
        ask: { fa: "همکاری از شرکت رفته. چه باید کرد؟", en: "Someone has left the company. What should happen?" },
        options: [
          { fa: "هیچ", en: "Nothing" },
          { fa: "مدیر سیستم دسترسی اش را قطع کند", en: "An admin stops their access" },
          { fa: "گذرواژه اش را به بقیه بدهیم", en: "Share their password" },
        ],
        answer: 1,
        why: { fa: "کارهای ثبت شده اش می ماند، فقط دیگر وارد نمی شود.", en: "Their recorded work stays; they just can't sign in any more." },
      },
    ],
  },
  {
    key: "record",
    section: "lead",
    need: "manage",
    title: { fa: "کارنامه و قدردانی", en: "Records and thanks" },
    gain: { fa: "درباره حقوق و پاداش با مدرک حرف می زنید.", en: "You can talk about pay and bonuses with facts." },
    route: "/learn?tab=team",
    steps: [
      {
        target: "learn-team",
        title: { fa: "همه در یک جدول", en: "Everyone in one table" },
        body: { fa: "آموزش، کارهای سر وقت، تماس ها و تحویل ها. روی نام بزنید تا کارنامه کامل باز شود.", en: "Lessons, work done on time, calls and handovers. Tap a name for the full record." },
      },
      {
        target: "learn-team",
        title: { fa: "عدد، همه ماجرا نیست", en: "Numbers are not the whole story" },
        body: { fa: "فقط کار ثبت شده دیده می شود و کار هر نقش فرق دارد. فروشنده را با انباردار مقایسه نکنید؛ هر کس را با ماه قبل خودش بسنجید.", en: "Only recorded work shows, and each role is different. Don't compare a seller with a storekeeper; compare each person with their own last month." },
      },
      {
        target: "learn-team",
        title: { fa: "قدردانی", en: "Saying thanks" },
        body: { fa: "کار خوب را همان روز با یک جمله ثبت کنید. همکارتان خبردار می شود و در کارنامه اش می ماند.", en: "Record good work the same day, in one sentence. Your colleague is told, and it stays in their record." },
      },
    ],
    quiz: [
      {
        ask: { fa: "کسی این ماه فقط سه کار مهلت دار داشته. درصد خوش قولی اش چقدر معنی دارد؟", en: "Someone had only three tasks with a deadline. What does their on-time rate tell you?" },
        options: [
          { fa: "کم؛ باید داده بیشتری جمع شود", en: "Little; you need more data" },
          { fa: "کاملا دقیق است", en: "It is exact" },
          { fa: "یعنی تنبل است", en: "That they are lazy" },
        ],
        answer: 0,
        why: { fa: "برای همین کمتر از پنج کار، درصد نشان داده نمی شود.", en: "That's why no rate is shown below five tasks." },
      },
      {
        ask: { fa: "چه کسی درباره حقوق تصمیم می گیرد؟", en: "Who decides about pay?" },
        options: [
          { fa: "سامانه", en: "The portal" },
          { fa: "مدیر، با کمک کارنامه و گفتگو", en: "The manager, with the record and a talk" },
          { fa: "هر کس امتیاز بیشتر دارد خودش", en: "Whoever has the most points" },
        ],
        answer: 1,
        why: { fa: "سامانه فقط مدرک را آماده می کند.", en: "The portal only prepares the facts." },
      },
    ],
  },
];

export const LESSON = Object.fromEntries(LESSONS.map((l) => [l.key, l])) as Record<LessonKey, Lesson>;
