const STORAGE_KEY = "expense-tracker-data";
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "INR"
});
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric"
});

const elements = {
  form: document.getElementById("expenseForm"),
  title: document.getElementById("title"),
  amount: document.getElementById("amount"),
  category: document.getElementById("category"),
  date: document.getElementById("date"),
  formError: document.getElementById("formError"),
  searchInput: document.getElementById("searchInput"),
  filterCategory: document.getElementById("filterCategory"),
  sortSelect: document.getElementById("sortSelect"),
  expenseTable: document.getElementById("expenseTable"),
  emptyState: document.getElementById("emptyState"),
  totalAmount: document.getElementById("totalAmount"),
  transactionCount: document.getElementById("transactionCount"),
  highestExpense: document.getElementById("highestExpense"),
  resultCount: document.getElementById("resultCount"),
  todayLabel: document.getElementById("todayLabel")
};

let expenses = loadExpenses();
let categoryChart;
let timeChart;

const chartColors = [
  "#557c83",
  "#d98471",
  "#6d9f71",
  "#6f8fb3",
  "#c5a46d",
  "#8b7aa8",
  "#9aa1a9"
];

function loadExpenses() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

// Keep all writes centralized so localStorage stays in sync with the in-memory list.
function saveExpenses() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

function createExpense({ title, amount, category, date }) {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    amount: Number(amount),
    category,
    date
  };
}

function validateExpense(expense) {
  if (!expense.title || !expense.category || !expense.date) {
    return "Please complete all fields before adding an expense.";
  }

  if (!Number.isFinite(expense.amount) || expense.amount <= 0) {
    return "Amount must be greater than zero.";
  }

  return "";
}

function getVisibleExpenses() {
  const searchTerm = elements.searchInput.value.trim().toLowerCase();
  const selectedCategory = elements.filterCategory.value;
  const [sortKey, direction] = elements.sortSelect.value.split("-");
  const modifier = direction === "asc" ? 1 : -1;

  return expenses
    .filter((expense) => {
      const matchesTitle = expense.title.toLowerCase().includes(searchTerm);
      const matchesCategory =
        selectedCategory === "All" || expense.category === selectedCategory;
      return matchesTitle && matchesCategory;
    })
    .sort((a, b) => {
      if (sortKey === "amount") {
        return (a.amount - b.amount) * modifier;
      }

      return (parseExpenseDate(a.date) - parseExpenseDate(b.date)) * modifier;
    });
}

function parseExpenseDate(date) {
  return new Date(`${date}T00:00:00`);
}

function updateSummary() {
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const highest = expenses.reduce(
    (max, expense) => Math.max(max, expense.amount),
    0
  );

  elements.totalAmount.textContent = currencyFormatter.format(total);
  elements.transactionCount.textContent = expenses.length;
  elements.highestExpense.textContent = currencyFormatter.format(highest);
}

function renderExpenseTable() {
  const visibleExpenses = getVisibleExpenses();
  elements.expenseTable.innerHTML = "";
  elements.resultCount.textContent = `${visibleExpenses.length} ${
    visibleExpenses.length === 1 ? "item" : "items"
  }`;

  visibleExpenses.forEach((expense) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(expense.title)}</td>
      <td><span class="category-pill">${escapeHtml(expense.category)}</span></td>
      <td>${dateFormatter.format(parseExpenseDate(expense.date))}</td>
      <td class="align-right">${currencyFormatter.format(expense.amount)}</td>
      <td class="align-right">
        <button class="delete-button" type="button" data-id="${expense.id}" aria-label="Delete ${escapeHtml(expense.title)}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;
    elements.expenseTable.appendChild(row);
  });

  elements.emptyState.classList.toggle("is-visible", visibleExpenses.length === 0);
}

function renderCharts() {
  const categoryData = groupByCategory();
  const timelineData = groupByDate();

  categoryChart.data.labels = categoryData.labels;
  categoryChart.data.datasets[0].data = categoryData.values;
  categoryChart.update();

  timeChart.data.labels = timelineData.labels;
  timeChart.data.datasets[0].data = timelineData.values;
  timeChart.update();
}

// Shape raw expenses into chart-friendly category totals.
function groupByCategory() {
  const totals = expenses.reduce((map, expense) => {
    map[expense.category] = (map[expense.category] || 0) + expense.amount;
    return map;
  }, {});

  return {
    labels: Object.keys(totals),
    values: Object.values(totals)
  };
}

// Combine same-day purchases so the bar chart remains readable.
function groupByDate() {
  const totals = expenses.reduce((map, expense) => {
    map[expense.date] = (map[expense.date] || 0) + expense.amount;
    return map;
  }, {});

  const sortedDates = Object.keys(totals).sort(
    (a, b) => parseExpenseDate(a) - parseExpenseDate(b)
  );

  return {
    labels: sortedDates.map((date) =>
      new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
        parseExpenseDate(date)
      )
    ),
    values: sortedDates.map((date) => totals[date])
  };
}

function initializeCharts() {
  const sharedOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          boxWidth: 12,
          color: "#5f6670",
          font: { family: "Poppins" }
        }
      }
    }
  };

  categoryChart = new Chart(document.getElementById("categoryChart"), {
    type: "pie",
    data: {
      labels: [],
      datasets: [
        {
          data: [],
          backgroundColor: chartColors,
          borderColor: "#ffffff",
          borderWidth: 3
        }
      ]
    },
    options: sharedOptions
  });

  timeChart = new Chart(document.getElementById("timeChart"), {
    type: "bar",
    data: {
      labels: [],
      datasets: [
        {
          label: "Daily spend",
          data: [],
          backgroundColor: "#557c83",
          borderRadius: 8,
          maxBarThickness: 44
        }
      ]
    },
    options: {
      ...sharedOptions,
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#747b84", font: { family: "Poppins" } }
        },
        y: {
          beginAtZero: true,
          grid: { color: "#ece7df" },
          ticks: { color: "#747b84", font: { family: "Poppins" } }
        }
      }
    }
  });
}

function renderApp() {
  updateSummary();
  renderExpenseTable();
  renderCharts();
}

function handleFormSubmit(event) {
  event.preventDefault();

  const expense = createExpense({
    title: elements.title.value,
    amount: elements.amount.value,
    category: elements.category.value,
    date: elements.date.value
  });
  const validationError = validateExpense(expense);

  if (validationError) {
    elements.formError.textContent = validationError;
    return;
  }

  elements.formError.textContent = "";
  expenses.unshift(expense);
  saveExpenses();
  elements.form.reset();
  elements.date.valueAsDate = new Date();
  renderApp();
}

function handleDelete(event) {
  const button = event.target.closest(".delete-button");

  if (!button) {
    return;
  }

  const row = button.closest("tr");
  row.style.opacity = "0";
  row.style.transform = "translateY(8px)";

  window.setTimeout(() => {
    expenses = expenses.filter((expense) => expense.id !== button.dataset.id);
    saveExpenses();
    renderApp();
  }, 180);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return entities[character];
  });
}

function bindEvents() {
  elements.form.addEventListener("submit", handleFormSubmit);
  elements.expenseTable.addEventListener("click", handleDelete);
  elements.searchInput.addEventListener("input", renderExpenseTable);
  elements.filterCategory.addEventListener("change", renderExpenseTable);
  elements.sortSelect.addEventListener("change", renderExpenseTable);
}

function initializeApp() {
  elements.date.valueAsDate = new Date();
  elements.todayLabel.textContent = dateFormatter.format(new Date());
  initializeCharts();
  bindEvents();
  renderApp();
}

initializeApp();
