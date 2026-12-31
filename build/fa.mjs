const skills = {
  '.NET': ['.NET', 'فریمورک اصلی من ASP.NET Core، Razor Pages، Blazor و Entity Framework است.'],
  'Source Control': ['Source Control', 'هر روز با Git کار می‌کنم: برنچ می‌سازم و کامیت‌های کوچک می‌زنم تا بازبینی‌اش راحت باشد.'],
  Architecture: ['Architecture', 'با معماری تمیز و DDD کار می‌کنم تا هر بخش برنامه یک کار مشخص داشته باشد و تستش راحت باشد.'],
  'Self-Documenting Code': ['Self-Documenting Code', 'اسم‌های واضح و متدهای کوتاه می‌گذارم تا کد بدون کامنت اضافه هم خوانا باشد.'],
  Databases: ['Databases', 'SQL Server و SQLite را با Entity Framework استفاده می‌کنم: طراحی دیتابیس، نوشتن کوئری و مدیریت تغییرات.'],
  'AI Tools': ['AI Tools', 'برای سریع‌تر جلو رفتن از AI کمک می‌گیرم، ولی همه خروجی‌هایش را خودم بررسی می‌کنم.'],
  Agile: ['Agile', 'در دورهای کوتاه کار می‌کنم، بازخورد می‌گیرم و هر مرحله یک نسخه قابل استفاده تحویل می‌دهم.'],
  Security: ['Security', 'ورودی‌ها را بررسی می‌کنم، ورود کاربران را امن انجام می‌دهم و از اطلاعات حساس و داده‌های کاربران محافظت می‌کنم.'],
  'CI/CD': ['CI/CD', 'بیلد و انتشار را خودکار می‌کنم تا با هر push نسخه جدید منتشر شود.'],
  'Windows Server': ['Windows Server', 'برنامه‌های ASP.NET را روی IIS و Plesk بالا می‌آورم و میزبانی می‌کنم.'],
};

const summaries = {
  prodkeeper: 'برنامه ویندوزی برای مدیریت برنامه‌های در حال اجرا؛ امکانات Git، استقرار، پشتیبان‌گیری، بررسی وضعیت CI، پایش لحظه‌ای، برد کانبان، گزارش‌گیری و یک خزانه رمزگذاری‌شده برای پسوردها.',
  'tsma-client': 'سامانه فروش عمده برای نمایندگان TSMA؛ کاتالوگ، قیمت و تخفیف ویژه نمایندگان، تخمین حجم بار در سبد خرید، پیگیری سفارش، چاپ پیش‌فاکتور و اعلان وضعیت سفارش.',
  'tsma-career': 'سامانه استخدام شرکت اسباب‌بازی‌سازی TSMA؛ فهرست فرصت‌های شغلی، فرم چندمرحله‌ای با عکس، ورود با رمز یک‌بارمصرف و پیگیری وضعیت درخواست.',
  'tsma-pro': 'سامانه مدیریت تولید TSMA با پنل تحت وب Blazor و API مبتنی بر ASP.NET Core برای مدیریت محصولات و قطعات.',
  'beta-pro': 'سامانه ماژولار عملیات تولید شامل مدیریت تولید و کنترل خط، انبار، تدارکات، امور مالی، کنترل کیفیت آزمایشگاهی، ممیزی و داشبورد.',
  overtime: 'فروشگاه اینترنتی کفش ورزشی؛ فیلتر برند، دسته و قیمت، گالری تصاویر، سبد خرید، ورود با رمز یک‌بارمصرف، حالت روشن و تیره و پنل مدیریت جدا.',
  toysino: 'فروشگاه آنلاین اسباب‌بازی؛ فیلتر دسته، قیمت و برند، گالری تصاویر، سبد خرید، لیست علاقه‌مندی‌ها، پیگیری سفارش و حالت روشن و تیره.',
  aae: 'وب‌سایت سه‌زبانه آرکا آلتین الکترونیک، فروشنده دستگاه‌های اسکن زمین؛ کاتالوگ محصولات، مقاله و ویدئو به فارسی، انگلیسی و عربی.',
  'aae-geoseeker': 'پروژه‌ای برای GeoSeeker، دستگاه اسکن زمین از شرکت آرکا آلتین الکترونیک.',
  tsma: 'وب‌سایت چندزبانه شرکت اسباب‌بازی‌سازی TSMA؛ کاتالوگ محصولات، وبلاگ و اخبار.',
  'tsma-panel': 'پنل مدیریت سایت‌ها و سامانه‌های TSMA؛ مدیریت محصولات، قیمت عمده، سفارش‌ها، مشتریان، رزومه‌ها و محتوای سایت، با داشبورد، خروجی کاتالوگ و دسترسی مبتنی بر نقش.',
};

const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const formatMonth = new Intl.DateTimeFormat('fa-IR', { calendar: 'gregory', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function persian(site) {
  const Status = 'آماده همکاری پروژه‌ای';
  const Pitch = 'مشکلات را با کد حل می‌کنم.';
  return {
    ...site,
    Owner: { ...site.Owner, FirstName: 'عدنان', LastName: 'عبداله زاده', Role: 'توسعه‌دهنده فول‌استک', Status, Pitch,
      Bio: 'بیشتر روی توسعه وب و معماری نرم‌افزار کار می‌کنم؛ کد تمیز و تجربه کاربری خوب برایم مهم است.' },
    Contact: { ...site.Contact, Subtitle: 'پروژه‌ای در ذهن دارید؟ بیایید درباره‌اش حرف بزنیم.',
      Intro: 'فرم را پر کنید یا مستقیم ایمیل بزنید؛ زود جواب می‌دهم.', Availability: Status, AvailabilityBadge: 'آماده همکاری' },
    Skills: site.Skills.map(skill => {
      const [Name, Description] = skills[skill.Name] ?? [skill.Name, skill.Description];
      return { ...skill, Name, Description };
    }),
    Projects: site.Projects.map(project => ({
      ...project, Summary: summaries[project.Id] ?? project.Summary,
      Period: project.Period?.replace(/([A-Z][a-z]{2}) (\d{4})/g, (match, month, year) =>
        months.includes(month)
          ? formatMonth.format(Date.UTC(year, months.indexOf(month))).replace(/\u0647\u0654/g, '\u0647')
          : match) ?? '',
    })),
  };
}
