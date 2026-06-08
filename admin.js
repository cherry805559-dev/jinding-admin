const loginPanel = document.querySelector("#loginPanel");
const ordersPanel = document.querySelector("#ordersPanel");
const loginForm = document.querySelector("#loginForm");
const logoutButton = document.querySelector("#logoutButton");
const ordersList = document.querySelector("#ordersList");
const orderCount = document.querySelector("#orderCount");
const searchInput = document.querySelector("#searchInput");
const statusFilter = document.querySelector("#statusFilter");
const productFilter = document.querySelector("#productFilter");
const refreshButton = document.querySelector("#refreshButton");
const backendConfig = window.ORDER_BACKEND || {};
const statuses = ["新訂單", "已聯絡", "製作中", "已完成", "已取消"];

const adminClient = backendConfig.supabaseUrl && backendConfig.supabaseAnonKey && window.supabase
  ? window.supabase.createClient(backendConfig.supabaseUrl, backendConfig.supabaseAnonKey)
  : null;

let orders = [];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shortId(id) {
  return id ? `ORD-${String(id).slice(0, 8).toUpperCase()}` : "未產生編號";
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString("zh-TW") : "未填";
}

function showOrdersPanel() {
  loginPanel.classList.add("hidden");
  ordersPanel.classList.remove("hidden");
  logoutButton.classList.remove("hidden");
}

function showLoginPanel() {
  loginPanel.classList.remove("hidden");
  ordersPanel.classList.add("hidden");
  logoutButton.classList.add("hidden");
}

function getFilteredOrders() {
  const keyword = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const product = productFilter.value;

  return orders.filter((order) => {
    const haystack = [
      order.id,
      order.product,
      order.customer_name,
      order.phone,
      order.note
    ].join(" ").toLowerCase();

    const matchesKeyword = !keyword || haystack.includes(keyword);
    const matchesStatus = !status || order.status === status;
    const matchesProduct = !product || order.product === product;

    return matchesKeyword && matchesStatus && matchesProduct;
  });
}

function renderOrders() {
  const filteredOrders = getFilteredOrders();
  orderCount.textContent = `共 ${filteredOrders.length} 筆訂單`;

  if (!adminClient) {
    ordersList.innerHTML = "<article class=\"order-card empty-card\">尚未設定資料庫。請先建立 Supabase，並填寫 config.js。</article>";
    return;
  }

  if (!filteredOrders.length) {
    ordersList.innerHTML = "<article class=\"order-card empty-card\">目前沒有符合條件的訂單。</article>";
    return;
  }

  ordersList.innerHTML = filteredOrders.map((order) => {
    const statusOptions = statuses.map((status) => {
      const selected = status === order.status ? "selected" : "";
      return `<option value="${escapeHtml(status)}" ${selected}>${escapeHtml(status)}</option>`;
    }).join("");

    return `
      <article class="order-card">
        <div class="order-card-header">
          <div>
            <h2 class="customer-name">${escapeHtml(order.customer_name || "未填姓名")}</h2>
            <p class="order-meta">${escapeHtml(shortId(order.id))} · ${escapeHtml(order.phone || "未填電話")}</p>
            <p class="order-meta">建立時間：${escapeHtml(formatDateTime(order.created_at))}</p>
          </div>
          <span class="order-id">${escapeHtml(shortId(order.id))}</span>
        </div>

        <div class="tag-row">
          <span class="product-tag">${escapeHtml(order.product || "未填商品")}</span>
          <span class="status-tag">${escapeHtml(order.status || "新訂單")}</span>
        </div>

        <div class="product-box">
          <p>商品：${escapeHtml(order.product || "")} · 數量：${escapeHtml(order.quantity || 1)}</p>
        </div>

        <div class="order-fields">
          <label class="field-group">
            <span class="field-label">訂單狀態</span>
            <select class="status-select" data-id="${escapeHtml(order.id)}">
              ${statusOptions}
            </select>
          </label>
          <label class="field-group">
            <span class="field-label">需要日期</span>
            <input class="date-input" data-id="${escapeHtml(order.id)}" type="date" value="${escapeHtml(order.needed_date || "")}">
          </label>
          <label class="field-group full">
            <span class="field-label">備註需求</span>
            <textarea class="note-input" data-id="${escapeHtml(order.id)}" rows="4">${escapeHtml(order.note || "")}</textarea>
          </label>
        </div>
      </article>
    `;
  }).join("");
}

async function loadOrders() {
  if (!adminClient) {
    renderOrders();
    return;
  }

  ordersList.innerHTML = "<article class=\"order-card empty-card\">載入中...</article>";

  const { data, error } = await adminClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    ordersList.innerHTML = `<article class="order-card empty-card">讀取失敗：${escapeHtml(error.message)}</article>`;
    return;
  }

  orders = data || [];
  renderOrders();
}

async function updateOrder(id, changes) {
  if (!adminClient || !id) {
    return;
  }

  const { error } = await adminClient.from("orders").update(changes).eq("id", id);

  if (error) {
    alert("更新失敗，請稍後再試。");
    await loadOrders();
    return;
  }

  const order = orders.find((item) => item.id === id);

  if (order) {
    Object.assign(order, changes);
  }

  renderOrders();
}

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!adminClient) {
    alert("尚未設定 Supabase。");
    return;
  }

  const formData = new FormData(loginForm);
  const email = formData.get("email");
  const password = formData.get("password");
  const { error } = await adminClient.auth.signInWithPassword({ email, password });

  if (error) {
    alert("登入失敗，請確認帳號密碼。");
    return;
  }

  showOrdersPanel();
  await loadOrders();
});

logoutButton?.addEventListener("click", async () => {
  if (adminClient) {
    await adminClient.auth.signOut();
  }

  showLoginPanel();
});

ordersList?.addEventListener("change", async (event) => {
  const id = event.target.dataset.id;

  if (event.target.matches(".status-select")) {
    await updateOrder(id, { status: event.target.value });
  }

  if (event.target.matches(".date-input")) {
    await updateOrder(id, { needed_date: event.target.value || null });
  }
});

ordersList?.addEventListener("blur", async (event) => {
  if (event.target.matches(".note-input")) {
    await updateOrder(event.target.dataset.id, { note: event.target.value });
  }
}, true);

[searchInput, statusFilter, productFilter].forEach((input) => {
  input?.addEventListener("input", renderOrders);
  input?.addEventListener("change", renderOrders);
});

refreshButton?.addEventListener("click", loadOrders);

showLoginPanel();

if (adminClient) {
  adminClient.auth.getSession().then(({ data }) => {
    if (data.session) {
      showOrdersPanel();
      loadOrders();
    }
  });
}
