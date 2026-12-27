(function app() {
  "use strict";

  const data = window.pgskDemo;
  const serverTest = window.location.pathname === "/test/" && /^https?:$/.test(window.location.protocol);
  const cooperativeName = "Потребительский гаражно-строительный кооператив «Котляково-2»";
  const quarterLabels = ["I", "II", "III", "IV"];
  const main = document.querySelector("main");
  const navigation = document.querySelector(".navigation");
  const menuButton = document.querySelector(".menu-button");
  const dialog = document.querySelector("#feedback");
  const memory = new Map();
  const numberFormat = new Intl.NumberFormat("ru-RU");
  const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });
  const timestampFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeStyle: "short" });
  const fullDateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "UTC" });
  const demoRequests = loadDemoRequests();
  let loginStep = "email";
  let loginEmail;
  let calculated = null;
  let localPdfUrl;
  const fileAnnouncement = { slug: "launch", ...window.pgskFileAnnouncement };
  let homeAnnouncements = serverTest ? [] : [fileAnnouncement];
  let announcementRoute = null;

  function noticePdf() {
    if (window.location.protocol !== "file:" || !data.pdfBase64) return encodeURI(data.notice.pdf);
    if (!localPdfUrl) {
      const bytes = Uint8Array.from(atob(data.pdfBase64), char => char.charCodeAt(0));
      localPdfUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    }
    return localPdfUrl;
  }

  function readDemo(key) {
    try { return sessionStorage.getItem(`pgsk-demo:${key}`) ?? memory.get(key); }
    catch { return memory.get(key); }
  }

  function writeDemo(key, value) {
    memory.set(key, value);
    try { sessionStorage.setItem(`pgsk-demo:${key}`, value); }
    catch { /* The same demo still works when local-file storage is disabled. */ }
  }

  function loadDemoRequests() {
    try {
      const requests = JSON.parse(readDemo("requests") ?? "[]");
      return Array.isArray(requests) ? requests.filter(request => request && typeof request === "object") : [];
    } catch {
      return [];
    }
  }

  const signedIn = () => serverTest ? Boolean(calculated) : readDemo("signed-in") === "yes";
  const ownGarages = () => serverTest ? calculated?.garages ?? [] : data.garages;
  const amount = value => `${numberFormat.format(value)} ₽`;
  const total = garage => garage.charges.reduce((sum, item) => sum + item.principal + item.penalty, 0);
  const testedTotal = garage => garage.charges.reduce(
    (sum, item) => sum + BigInt(item.principal_kopecks) + BigInt(item.penalty_kopecks), 0n,
  );
  const displayDate = iso => fullDateFormat.format(new Date(iso));
  const displayPeriod = (year, quarter) => year ? `${quarterLabels[quarter - 1]} квартал ${year} года` : "—";
  const arrow = '<span aria-hidden="true">→</span>';
  const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  function displayKopecks(value) {
    const cents = BigInt(value);
    const positive = cents < 0n ? -cents : cents;
    const fraction = positive % 100n;
    return `${cents < 0n ? "−" : ""}${numberFormat.format(positive / 100n)}${fraction ? "," + String(fraction).padStart(2, "0") : ""} ₽`;
  }

  async function refreshCalculation() {
    const response = await fetch("/test/balances");
    if (response.status === 401) {
      calculated = null;
      return;
    }
    if (!response.ok) throw new Error("Расчёт пока недоступен.");
    calculated = await response.json();
  }

  function routePath() {
    return window.location.hash.slice(1).replace(/\/+$/, "") || "/";
  }

  async function refreshAnnouncements() {
    if (!serverTest) return;
    const path = routePath();
    if (path === "/") {
      const response = await fetch("/test/news");
      if (response.ok) homeAnnouncements = await response.json();
      return;
    }
    if (!signedIn() || !/^\/announcements(?:\/|$)/.test(path)) return;
    const slug = path === "/announcements" ? "archive" : path.slice("/announcements/".length);
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) return;
    const response = await fetch("/test/news/" + slug);
    const value = response.ok ? await response.json() : null;
    if (routePath() === path) announcementRoute = { path, value };
  }

  function menuOpen(isOpen) {
    navigation.classList.toggle("is-open", isOpen);
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Меню");
  }

  function nextDeadline() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const year = today.getFullYear();
    const dates = data.quarters.map(quarter => new Date(year, quarter.month, 10));
    return dates.find(date => date >= today) ?? new Date(year + 1, 0, 10);
  }

  function page(title, content, options = {}) {
    const breadcrumb = options.back
      ? `<a class="breadcrumb" href="${options.back[0]}"${options.backNeedsReceipt ? " data-back-needs-receipt" : ""}>← ${options.back[1]}</a>`
      : "";
    return `<section class="${options.account ? "account-page account-detail" : ""}">
      <div class="wrap page ${options.readable ? "readable" : ""}">
        ${breadcrumb}
        <h1>${title}</h1>
        ${content}
      </div>
    </section>`;
  }

  function announcementCard(item) {
    const link = "#/announcements/" + encodeURIComponent(item.slug);
    return `<article class="news-card">
      <h3><a href="${link}">${escape(item.title)}</a></h3>
      <p>${escape(item.excerpt)}</p>
      <a class="text-link" href="${link}">Читать полностью ${arrow}</a>
    </article>`;
  }

  function home() {
    const deadline = nextDeadline();
    const quarter = quarterLabels[Math.floor(deadline.getMonth() / 3)];
    return `<section class="hero">
      <div class="wrap hero-inner">
        <div>
          <h1>Объявления<br>и оплата взносов</h1>
          <p class="hero-summary">Проверьте задолженность по своему гаражу в личном кабинете.</p>
          <a class="button" href="#/account">Проверить задолженность ${arrow}</a>
        </div>
        <aside class="due-card" aria-labelledby="due-title">
          <h2 class="due-kicker" id="due-title">Ближайший срок оплаты</h2>
          <p class="due-date">${dateFormat.format(deadline)}</p>
          <p class="due-period">Членский взнос за ${quarter} квартал ${deadline.getFullYear()} года</p>
          <a class="text-link" href="#/payment">График взносов ${arrow}</a>
        </aside>
      </div>
    </section>
    <div class="wrap home-main">
      <section class="home-news" aria-labelledby="news-heading">
        <h2 id="news-heading">Объявления Правления</h2>
        <div class="news-list">${homeAnnouncements.map(announcementCard).join("") || "<p>Объявлений пока нет.</p>"}</div>
        <a class="text-link news-archive" href="#/announcements">Все объявления ${arrow}</a>
      </section>
      <aside class="home-side" aria-label="Сведения о кооперативе">
        <h2>О кооперативе</h2>
        <a class="quick-link" href="#/details">Реквизиты ПГСК ${arrow}</a>
        <a class="quick-link" href="#/contacts">Контакты Правления ${arrow}</a>
      </aside>
    </div>`;
  }

  function payment() {
    const year = nextDeadline().getFullYear();
    const rows = data.quarters.map((quarter, index) => `<tr>
      <th scope="row">${quarterLabels[index]} квартал ${year} года</th><td>${quarter.period}</td><td>${quarter.deadline}</td><td class="money">${amount(quarter.fee)}</td>
    </tr>`).join("");
    return page("Оплата взносов", `<section class="block" aria-labelledby="schedule-title"><h2 id="schedule-title">График взносов</h2>
        <div class="scroll-table"><table class="payment-schedule" aria-label="Сроки и суммы членских взносов">
          <thead><tr><th scope="col">Квартал</th><th scope="col">Период</th><th scope="col">Срок оплаты</th><th scope="col">Членский взнос</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </section>
      <section class="block"><h2>Банковские реквизиты</h2><p>Реквизиты будут опубликованы позже.</p></section>`,
      { readable: true, back: ["#/", "Главная"] });
  }

  function details() {
    return page("Реквизиты ПГСК", `<dl class="details-list block">
      <div><dt>Полное наименование</dt><dd>${cooperativeName}</dd></div>
      <div><dt>ОГРН</dt><dd>1037700137782</dd></div>
      <div><dt>ИНН</dt><dd>7724157087</dd></div>
      <div><dt>КПП</dt><dd>772601001</dd></div>
      <div><dt>Фактический адрес</dt><dd>${data.address}</dd></div>
    </dl>`, { readable: true, back: ["#/", "Главная"] });
  }

  function contacts() {
    return page("Контакты Правления", `<div class="block">
      <h2>Фактический адрес</h2><address>${data.address}</address>
      <div class="page-actions"><button class="button" type="button" data-feedback>Написать Правлению ${arrow}</button></div>
    </div>`, { readable: true, back: ["#/", "Главная"] });
  }

  function privacy() {
    return page("Обработка персональных данных", `<div class="block article">
      <p>В этом макете используются вымышленные данные. Для проверки форм используйте тестовые контакты и файлы.</p>
      <p>В рабочей версии политика будет описывать обработку данных в формах обратной связи, личном кабинете и журнале уведомлений. Перед отправкой обращения пользователь сможет прочитать отдельный текст согласия.</p>
      <p>Запросы об уточнении или удалении персональных данных принимаются письменно по фактическому адресу ПГСК — ${data.address}.</p>
    </div>`, { readable: true, back: ["#/", "Главная"] });
  }

  function login() {
    const fields = loginStep === "code"
      ? `<div class="demo-code">Демо-код для входа <strong>${data.code}</strong></div>
        <div class="field"><label class="label" for="login-code">Одноразовый код</label>
        <input id="login-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="6 цифр"></div>
        <button class="button" type="submit">Войти ${arrow}</button>
        <button class="button button-outline" type="button" data-login-back>Изменить электронную почту</button>`
      : `<div class="field"><label class="label" for="login-email">Электронная почта</label>
        <input id="login-email" name="email" type="email" autocomplete="email" required value="demo@example.test"></div>
        <button class="button" type="submit">Получить код ${arrow}</button>`;

    return `<section class="account-page"><div class="wrap page">
      <div class="login">
        <a class="breadcrumb" href="#/">← Главная</a>
        <div class="block">
          <h1>Личный кабинет</h1>
          <p class="page-intro">${serverTest
            ? "Тестовый кабинет. Укажите адрес из реестра, например demo@example.test, и используйте демо-код."
            : "В рабочей версии код приходит на электронную почту, указанную в реестре ПГСК. В макете используйте демо-код."}</p>
          <form id="login-form" class="login-form">${fields}<p class="form-error" id="login-error" role="alert" hidden></p></form>
        </div>
      </div>
    </div></section>`;
  }

  function history() {
    const requests = serverTest
      ? demoRequests.filter(item => item.ownerId === calculated.owner_id &&
          ownGarages().some(garage => garage.number === item.garage))
      : [...demoRequests, ...data.requests];
    return requests.map(item => `<li>
      <div><strong>${escape(item.subject)}</strong>
        <time>${escape(item.date)} · гараж № ${escape(item.garage)}</time>
      </div><span class="status">${escape(item.status)}</span>
    </li>`).join("");
  }

  function testInbox() {
    const messages = calculated.mail.map(message => `<li>
      <h3>${escape(message.subject)}</h3>
      <p class="field-hint">От ${escape(message.sender)} · ${escape(timestampFormat.format(new Date(message.delivered_at)))}</p>
      <p>${escape(message.body)}</p>
      <a class="text-link" href="/test/notices/${message.notice_id}/pdf">Скачать PDF уведомления ${arrow}</a>
    </li>`).join("");
    return `<section class="block test-inbox" aria-labelledby="test-mail-title">
      <h2 id="test-mail-title">Тестовые письма</h2>
      ${messages ? `<ul class="test-messages">${messages}</ul>` : "<p>Новых тестовых писем пока нет.</p>"}
    </section>`;
  }

  function account() {
    const garages = ownGarages().map(garage => `<section class="block">
      <h3>Гараж № ${escape(garage.number)}</h3>
      <strong class="garage-amount money">${serverTest ? displayKopecks(testedTotal(garage)) : amount(total(garage))}</strong>
      <a class="text-link" href="#/account/garage/${encodeURIComponent(garage.number)}">Детализация ${arrow}</a>
    </section>`).join("");
    const balance = serverTest
      ? displayKopecks(ownGarages().reduce((sum, garage) => sum + testedTotal(garage), 0n))
      : amount(data.garages.reduce((sum, garage) => sum + total(garage), 0));
    const calculation = serverTest
      ? `Тестовая загрузка № ${calculated.batch} · расчёт на ${displayDate(calculated.as_of)}`
      : `По демонстрационным данным на ${data.notice.date}`;
    const requests = history();

    return `<section class="account-page"><div class="wrap page account-overview">
      <a class="breadcrumb" href="#/">← Главная</a>
      <div class="account-head"><h1>Личный кабинет</h1><button class="button button-outline" type="button" data-logout>Выйти</button></div>
      <section class="summary" aria-label="Общий остаток задолженности">
        <div>Общая задолженность</div>
        <strong class="money">${serverTest && !calculated.batch ? "—" : balance}</strong>
        <p>${serverTest && !calculated.batch ? "В тестовой базе пока нет подтверждённых загрузок." : calculation}</p>
      </section>
      <div class="garages">${garages || "<p>К Вашей учётной записи пока не привязаны гаражи.</p>"}</div>
      ${serverTest ? testInbox() : ""}
      <section class="block account-requests"><h2>Мои обращения</h2>${requests
        ? `<ul class="request-list">${requests}</ul>` : "<p>У Вас пока нет тестовых обращений.</p>"}</section>
    </div></section>`;
  }

  function breakdown(garage) {
    const rows = garage.charges.map(item => `<tr>
      <th scope="row">${serverTest ? displayPeriod(item.year, item.quarter) : item.quarter}</th><td>${escape(item.kind)}</td>
      <td class="money">${serverTest ? displayKopecks(item.principal_kopecks) : amount(item.principal)}</td>
      <td class="money">${serverTest ? displayKopecks(item.penalty_kopecks) : amount(item.penalty)}</td>
    </tr>`).join("");
    return `<div class="scroll-table table-breakdown" tabindex="0" role="region" aria-label="Детализация задолженности по кварталам">
      <table><thead><tr><th scope="col">Период</th><th scope="col">Вид взноса</th>
      <th scope="col">Долг по взносу</th><th scope="col">Пени</th></tr></thead>
      <tbody>${rows}<tr class="total-row"><th scope="row" colspan="3">Итого к оплате</th><td class="money"><strong>${serverTest ? displayKopecks(testedTotal(garage)) : amount(total(garage))}</strong></td></tr></tbody></table>
    </div>`;
  }

  function garageHistory(garage) {
    const rows = garage.history.map(item => `<tr>
      <th scope="row">${displayDate(item.date)}</th><td>${escape(item.description)}</td>
      <td>${displayPeriod(item.year, item.quarter)}</td><td>${escape(item.kind ?? "—")}</td>
      <td class="money">${displayKopecks(item.amount_kopecks)}</td>
    </tr>`).join("");
    return `<section class="block" aria-labelledby="garage-history-title">
      <h2 id="garage-history-title">История начислений и платежей</h2>
      ${rows ? `<div class="scroll-table" tabindex="0" role="region" aria-labelledby="garage-history-title">
        <table><thead><tr><th scope="col">Дата</th><th scope="col">Операция</th>
          <th scope="col">Период</th><th scope="col">Вид взноса</th><th scope="col">Сумма</th></tr></thead>
          <tbody>${rows}</tbody></table>
      </div>` : "<p>В загрузке нет операций на дату расчёта.</p>"}
    </section>`;
  }

  function garagePage(garage) {
    const notice = serverTest ? garage.notice : garage.number === data.notice.garage ? data.notice : null;
    const received = notice && (serverTest ? notice.received_at : readDemo(`received:${notice.id}`));
    const content = notice
      ? garageNotice(garage, notice, received) + (serverTest ? garageHistory(garage) : "")
      : `<p class="page-intro">Остаток задолженности на ${serverTest ? displayDate(calculated.as_of) : data.notice.date}</p>
      <div class="block">
        <h2 class="money">${serverTest ? displayKopecks(testedTotal(garage)) : amount(total(garage))}</h2>
        ${garage.charges.length ? breakdown(garage) : "<p>По этому гаражу задолженности нет.</p>"}
      </div>
      ${serverTest ? garageHistory(garage) : ""}
      <div class="page-actions"><button class="button" type="button" data-feedback data-garage="${escape(garage.number)}">Сверка задолженности</button></div>`;
    return page(`Гараж № ${escape(garage.number)}`, content, {
      account: true,
      back: ["#/account", "Личный кабинет"],
      backNeedsReceipt: Boolean(notice && !received),
    });
  }

  function garageNotice(garage, notice, received) {
    const date = serverTest ? `Расчёт на ${displayDate(notice.as_of)}` : notice.date;
    const pdf = serverTest ? `/test/notices/${notice.id}/pdf` : noticePdf();
    const pdfName = serverTest ? `Уведомление-${notice.number}.pdf` : notice.pdf;
    const reminder = serverTest ? notice.reminder : [
      "Своевременная оплата поможет урегулировать вопрос без обращения в суд.",
      "Если возникли сложности с оплатой, свяжитесь с Правлением, чтобы обсудить ситуацию.",
    ];
    const reconciliation = serverTest ? notice.reconciliation
      : "Напишите Правлению через форму «Сверка задолженности». Если оплата уже прошла, приложите квитанцию.";
    const confirmation = received
      ? `<p class="notice-status" role="status" tabindex="-1">Получение подтверждено ${escape(timestampFormat.format(new Date(received)))}</p>`
      : `<div class="notice-confirmation">
        <button class="button" type="button" data-confirm="${serverTest ? notice.id : ""}" aria-describedby="notice-receipt-hint">Подтверждаю получение</button>
        <p id="notice-receipt-hint">Подтвердите получение уведомления, чтобы вернуться в личный кабинет.</p>
      </div>`;
    return `<article class="block debt-notice" aria-labelledby="notice-title">
      <h2 id="notice-title">Уведомление о задолженности</h2>
      <p class="notice-meta">Образец № ${escape(notice.number ?? notice.id)} · ${escape(date)}</p>
      ${breakdown(garage)}
      <section class="notice-panel notice-payment" aria-labelledby="notice-payment-title">
        <h3 id="notice-payment-title">Реквизиты для оплаты</h3>
        <dl>
          <div><dt>Получатель</dt><dd>${escape(notice.recipient ?? cooperativeName)}</dd></div>
          <div><dt>Банковские реквизиты</dt><dd>${escape(notice.bank_details ?? "Реквизиты будут опубликованы позже.")}</dd></div>
          <div><dt>Пример назначения платежа</dt><dd>${escape(notice.purpose ?? `«Членские взносы и пени за гаражный бокс № ${garage.number}, [Ф. И. О.]».`)}</dd></div>
        </dl>
      </section>
      <section class="notice-panel notice-reminder" aria-labelledby="notice-reminder-title">
        <h3 id="notice-reminder-title">Просим не откладывать оплату</h3>
        <p>${reminder.map(escape).join("<br>")}</p>
      </section>
      <section class="notice-panel" aria-labelledby="notice-contact-title">
        <h3 id="notice-contact-title">Если Вы уже оплатили или хотите сверить расчёт</h3>
        <p>${escape(reconciliation)}</p>
      </section>
      <div class="page-actions">
        <a class="button button-outline" href="${pdf}" download="${escape(pdfName)}">Скачать PDF</a>
        <button class="button button-outline" type="button" data-feedback data-garage="${escape(garage.number)}">Сверка задолженности</button>
        ${confirmation}
      </div>
    </article>`;
  }

  function unknown() {
    return page("Страница не найдена", '<a class="button" href="#/">Открыть главную</a>', { readable: true });
  }

  function render(focus = false) {
    const path = routePath();
    document.body.classList.toggle("is-home", path === "/");
    const requiresSignIn = /^\/(?:account|announcements|payment|details|photos)(?:\/|$)/.test(path);
    let html;
    if (requiresSignIn && !signedIn()) html = login();
    else if (path === "/") html = home();
    else if (path === "/announcements") {
      const items = serverTest ? (announcementRoute?.path === path ? announcementRoute.value : null) : [fileAnnouncement];
      html = page("Все объявления", `<div class="news-list">${items?.map(announcementCard).join("") ||
        "<p>Объявлений пока нет.</p>"}</div>`,
        { readable: true, back: ["#/", "Главная"] });
    } else if (path.startsWith("/announcements/")) {
      const item = serverTest ? (announcementRoute?.path === path ? announcementRoute.value : null)
        : (path === "/announcements/launch" ? fileAnnouncement : null);
      if (item) {
        const paras = item.paragraphs.map(p => `<p>${escape(p)}</p>`).join("");
        html = page(escape(item.title), `<article class="article">${paras}</article>`,
          { readable: true, back: ["#/announcements", "Все объявления"] });
      } else html = unknown();
    } else if (path === "/payment") html = payment();
    else if (path === "/details") html = details();
    else if (path === "/contacts") html = contacts();
    else if (path === "/photos") html = page("Фотоальбом", '<p class="callout">Фотографии появятся позже.</p>', { readable: true, back: ["#/", "Главная"] });
    else if (path === "/privacy") html = privacy();
    else if (path === "/account" || path.startsWith("/account/")) {
      if (path === "/account") html = account();
      else {
        const garage = ownGarages().find(item =>
          path === `/account/garage/${encodeURIComponent(item.number)}`
          || (!serverTest && path === `/account/notice/${data.notice.id}` && item.number === data.notice.garage),
        );
        html = garage ? garagePage(garage) : unknown();
      }
    } else html = unknown();

    main.innerHTML = html;
    document.title = path === "/" ? "ПГСК «Котляково-2»" : `${main.querySelector("h1").textContent} — ПГСК «Котляково-2»`;
    for (const link of navigation.querySelectorAll("a")) {
      const href = link.hash.slice(1);
      const active = href === "/" ? path === href : path === href || path.startsWith(`${href}/`);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    if (focus) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  }

  function feedbackForm(garage) {
    const privateForm = Boolean(garage);
    const title = privateForm ? "Сверка задолженности" : "Написать Правлению";
    const requiredMark = ' <span aria-hidden="true">*</span>';
    const heading = `<button class="modal-close" type="button" data-close aria-label="Закрыть">×</button>
      <h2 id="feedback-title">${title}</h2>`;
    const contactsFields = `<div class="modal-grid">
      <div class="field"><label class="label" for="contact-email">Электронная почта${requiredMark}</label><input id="contact-email" name="email" type="email" autocomplete="email" required></div>
      <div class="field"><label class="label" for="contact-phone">Телефон${requiredMark}</label><input id="contact-phone" name="phone" type="tel" autocomplete="tel" required></div>
    </div>
    <div class="field"><label class="label" for="feedback-subject">Тема${requiredMark}</label><input id="feedback-subject" name="subject" required maxlength="120"></div>`;
    dialog.dataset.garage = garage ?? "";
    const formContent = `
      ${privateForm ? `<p class="feedback-garage">Гараж № ${escape(garage)}</p>` : ""}
      <p class="field-hint">Тестовые данные. * Обязательные поля.</p>
      <form id="feedback-form" novalidate>
        ${privateForm ? "" : contactsFields}
        <div class="field"><label class="label" for="feedback-message">Сообщение${requiredMark}</label><textarea id="feedback-message" name="message" rows="3" required maxlength="2000"></textarea></div>
        <div class="field"><label class="label" for="feedback-file">${privateForm ? "Прикрепить квитанцию" : "Прикрепить файл"} <span class="field-hint">(по желанию)</span></label>
          <input id="feedback-file" type="file" name="attachment">
          <div class="feedback-attachment" hidden><span role="status"></span><button class="button button-outline" type="button">Удалить файл</button></div>
        </div>
        <details class="consent"><summary>Текст согласия</summary>
          <p>Я даю ПГСК «Котляково-2» согласие на обработку ${privateForm ? "текста обращения и приложенных документов для сверки задолженности" : "указанных в форме контактных данных, текста обращения и вложения для рассмотрения обращения и ответа"}. В макете это пробное действие.</p>
        </details>
        <label class="consent-choice"><input type="checkbox" id="feedback-consent" name="consent" required> <span>Соглашаюсь на обработку персональных данных${requiredMark}</span></label>
        <div class="dialog-actions"><button class="button" type="submit">Отправить</button><button class="button button-outline" type="button" data-close>Отмена</button></div>
      </form>`;
    dialog.innerHTML = `<div class="feedback-header">${heading}</div><div class="feedback-body">${formContent}</div>`;
    prepareFeedback(dialog.querySelector("form"));
    dialog.showModal();
  }

  function prepareFeedback(form) {
    for (const field of form.querySelectorAll("[required]")) {
      const error = document.createElement("p");
      error.className = "form-error";
      error.id = `${field.id}-error`;
      error.hidden = true;
      const group = field.closest(".field, .consent-choice");
      group.insertAdjacentElement(field.type === "checkbox" ? "afterend" : "beforeend", error);
      field.setAttribute("aria-describedby", error.id);
      field.addEventListener("input", () => {
        if (field.hasAttribute("aria-invalid")) validateFeedbackField(field);
      });
    }
    const input = form.elements.attachment;
    const attachment = form.querySelector(".feedback-attachment");
    const fileName = attachment.querySelector("[role=status]");
    input.addEventListener("change", () => {
      const file = input.files[0];
      attachment.hidden = !file;
      fileName.textContent = file?.name ?? "";
    });
    attachment.querySelector("button").addEventListener("click", () => {
      input.value = "";
      input.focus();
      input.dispatchEvent(new Event("change"));
    });
  }

  function validateFeedbackField(field) {
    const valid = field.validity.valid && Boolean(field.value.trim());
    const error = document.getElementById(`${field.id}-error`);
    error.hidden = valid;
    if (valid) {
      field.removeAttribute("aria-invalid");
      error.textContent = "";
      return true;
    }
    field.setAttribute("aria-invalid", "true");
    if (field.type === "checkbox") error.textContent = "Подтвердите согласие перед отправкой.";
    else if (field.validity.typeMismatch) error.textContent = "Введите электронную почту в формате name@example.ru.";
    else error.textContent = "Заполните это поле.";
    return false;
  }

  function feedbackSent() {
    const garage = dialog.dataset.garage;
    if (garage) {
      demoRequests.unshift({
        date: dateFormat.format(new Date()), garage, ownerId: calculated?.owner_id,
        subject: "Сверка задолженности", status: "Новое",
      });
      writeDemo("requests", JSON.stringify(demoRequests));
    }
    dialog.innerHTML = `<div class="feedback-body feedback-result">
      <h2 id="feedback-title">Пробное обращение отправлено</h2>
      <p role="status">${garage ? "Обращение появилось в истории со статусом «Новое»." : "В рабочей версии обращение получит Правление."}</p>
      <button class="button" type="button" data-close>Готово</button>
    </div>`;
    dialog.querySelector("[data-close]").focus();
  }

  document.addEventListener("click", async event => {
    const button = event.target.closest("button");
    const link = event.target.closest("a");
    const menuIsOpen = menuButton.getAttribute("aria-expanded") === "true";
    if (menuIsOpen && button !== menuButton && (!navigation.contains(event.target) || link)) {
      menuOpen(false);
      if (link && navigation.contains(link) && link.hash === window.location.hash) main.focus();
    }
    if (link?.classList.contains("skip")) {
      event.preventDefault();
      main.focus();
      return;
    }
    if (link?.hasAttribute("data-back-needs-receipt")) {
      event.preventDefault();
      const confirm = main.querySelector("[data-confirm]");
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      confirm.focus({ preventScroll: true });
      confirm.closest(".notice-confirmation").scrollIntoView({
        behavior: reduceMotion ? "instant" : "smooth",
        block: "center",
      });
      return;
    }
    if (!button) return;
    if (button === menuButton) menuOpen(!menuIsOpen);
    else if (button.hasAttribute("data-feedback")) {
      const garage = button.dataset.garage;
      if (!garage || (signedIn() && ownGarages().some(item => item.number === garage))) feedbackForm(garage);
    } else if (button.hasAttribute("data-close")) dialog.close();
    else if (button.hasAttribute("data-login-back")) {
      loginStep = "email";
      render();
      document.querySelector("#login-email").focus();
    } else if (button.hasAttribute("data-confirm") && signedIn()) {
      if (serverTest) {
        const notice = ownGarages().find(garage => String(garage.notice?.id) === button.dataset.confirm)?.notice;
        if (!notice) return;
        button.disabled = true;
        try {
          const response = await fetch(`/test/notices/${notice.id}/receipt`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
          });
          if (!response.ok) throw new Error();
          notice.received_at = (await response.json()).received_at;
        } catch {
          const hint = document.getElementById("notice-receipt-hint");
          if (hint) hint.textContent = "Не удалось подтвердить получение. Попробуйте ещё раз.";
          button.disabled = false;
          return;
        }
      } else writeDemo(`received:${data.notice.id}`, new Date().toISOString());
      render();
      main.querySelector(".notice-status")?.focus({ preventScroll: true });
    } else if (button.hasAttribute("data-logout")) {
      if (serverTest) {
        await fetch("/test/logout", { method: "POST", headers: { "Content-Type": "application/json" } });
        calculated = null;
      }
      writeDemo("signed-in", "no");
      loginStep = "email";
      render(true);
    }
  });

  document.addEventListener("submit", async event => {
    const form = event.target;
    if (form.id === "login-form") {
      event.preventDefault();
      if (loginStep === "email") {
        loginEmail = String(new FormData(form).get("email")).trim();
        loginStep = "code";
        render();
        document.querySelector("#login-code").focus();
      } else if (String(new FormData(form).get("code")) === data.code) {
        if (serverTest) {
          const submit = form.querySelector("[type=submit]");
          submit.disabled = true;
          try {
            const response = await fetch("/test/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: loginEmail, code: data.code }),
            });
            if (!response.ok) throw new Error("Проверьте тестовую почту и демо-код.");
            await refreshCalculation();
            await refreshAnnouncements();
          } catch (error) {
            const message = form.querySelector("#login-error");
            message.textContent = error.message;
            message.hidden = false;
            submit.disabled = false;
            return;
          }
        } else writeDemo("signed-in", "yes");
        loginStep = "email";
        render(true);
      } else {
        const error = document.querySelector("#login-error");
        error.hidden = false;
        error.textContent = "Код не подошёл. Введите демо-код, показанный выше.";
      }
    } else if (form.id === "feedback-form") {
      event.preventDefault();
      const invalid = Array.from(form.querySelectorAll("[required]")).filter(field => !validateFeedbackField(field));
      if (invalid.length) {
        invalid[0].focus();
        return;
      }
      feedbackSent();
    }
  });

  dialog.addEventListener("close", () => { dialog.innerHTML = ""; });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      menuOpen(false);
      menuButton.focus();
    }
  });
  window.matchMedia("(max-width: 1020px)").addEventListener("change", () => menuOpen(false));
  window.addEventListener("hashchange", async () => {
    menuOpen(false);
    if (dialog.open) dialog.close();
    if (serverTest && /^\/account(?:\/|$)/.test(routePath())) {
      try { await refreshCalculation(); }
      catch { calculated = null; }
    }
    try { await refreshAnnouncements(); }
    catch { announcementRoute = null; }
    render(true);
  });

  render();
  if (serverTest) {
    (async () => {
      try { await refreshCalculation(); }
      catch { calculated = null; }
      try { await refreshAnnouncements(); }
      catch { announcementRoute = null; }
      render();
    })();
  }
})();
