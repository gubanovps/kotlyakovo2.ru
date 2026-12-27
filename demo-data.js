"use strict";

window.pgskDemo = {
  code: "246810",
  address: "г. Москва, ул. Промышленная, д. 12Б, стр. 2",
  quarters: [
    { period: "Январь — март", month: 0, deadline: "10 января", fee: 5000 },
    { period: "Апрель — июнь", month: 3, deadline: "10 апреля", fee: 5000 },
    { period: "Июль — сентябрь", month: 6, deadline: "10 июля", fee: 5000 },
    { period: "Октябрь — декабрь", month: 9, deadline: "10 октября", fee: 5000 },
  ],
  garages: [
    {
      number: "901",
      charges: [
        { quarter: "III квартал 2026 года", kind: "Членский взнос", principal: 2500, penalty: 300 },
        { quarter: "IV квартал 2026 года", kind: "Членский взнос", principal: 5000, penalty: 0 },
      ],
    },
    { number: "902", charges: [] },
  ],
  notice: {
    id: "DEMO-001",
    garage: "901",
    date: "21 декабря 2026 года",
    pdf: "Уведомление-демо.pdf",
  },
  requests: [
    { date: "14 декабря 2026 г.", garage: "901", subject: "Сверка оплаты за III квартал", status: "В работе" },
    { date: "2 декабря 2026 г.", garage: "902", subject: "Уточнение суммы взноса", status: "Закрыто" },
  ],
};
