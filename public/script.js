// // --------------------------------------------------------------------------

// fetch("http://localhost:3000/todos/id",{
//   method:"DELETE"
// })

// Remove old deleteDoneCallback and deleteTodo functions

// // --------------------------------------------------------------------------

// Utility to get API base URL (for deployment readiness)
const API_BASE = window.location.origin;

// State
let currentTodos = [];
let currentFilter = 'all';
let currentSort = 'createdAt';
let currentSearch = '';
let editingTodoId = null;
let isLoading = false;
let isEditMode = false;
let activeTodoDetailsId = null;
let lastFocusedElement = null;

function setLoading(loading) {
  isLoading = loading;
  const outputContainer = document.querySelector('.outputData');
  if (loading) {
    outputContainer.innerHTML = '<div class="loading-spinner"></div>';
  }
}

function clearTodoModalError() {
  const el = document.getElementById('todo-modal-error');
  el.textContent = '';
  el.style.display = 'none';
  document.getElementById('edit-due-date').classList.remove('input-error');
  document.getElementById('edit-priority').classList.remove('input-error');
}

function showTodoModalError(message, field) {
  const el = document.getElementById('todo-modal-error');
  el.textContent = message;
  el.style.display = 'block';
  document.getElementById('edit-due-date').classList.toggle('input-error', field === 'dueDate');
  document.getElementById('edit-priority').classList.toggle('input-error', field === 'priority');
}

function formatDueDate(dueDate) {
  return new Date(dueDate + 'T00:00:00Z').toLocaleDateString(undefined, { timeZone: 'UTC' });
}

function fetchAndRenderTodos() {
  if (!checkAuth()) return;
  setLoading(true);
  let url = `${API_BASE}/todos?filter=${encodeURIComponent(currentFilter)}&sort=${encodeURIComponent(currentSort)}`;
  if (currentSearch) url += `&search=${encodeURIComponent(currentSearch)}`;
  fetchWithAuth(url)
    .then(resp => {
      if (resp.status === 401) { clearAuth(); showAuthModal(false); return []; }
      console.log(resp);
      return resp.json();
    })
    .then(renderTodos)
    .catch(err => alert(err.message));
}

function renderTodos(data) {
  setLoading(false);
  currentTodos = data;
  const outputContainer = document.querySelector('.outputData');
  outputContainer.innerHTML = '';
  if (!data.length) {
    outputContainer.innerHTML = '<div class="empty-state">No todos found.</div>';
    return;
  }
  data.forEach(element => {
    const card = document.createElement('div');
    card.className = 'output' + (element.completed ? ' completed' : '');
    // Status badge
    const badge = document.createElement('span');
    badge.className = 'status-badge ' + (element.completed ? 'completed' : 'active');
    badge.textContent = element.completed ? 'Completed' : 'Active';
    // Priority badge (legacy todos without priority display as Medium)
    const pr = element.priority || 'Medium';
    const prBadge = document.createElement('span');
    prBadge.className = 'priority-badge ' + pr.toLowerCase();
    prBadge.textContent = 'Priority: ' + pr;
    // Title
    const title = document.createElement('p');
    title.id = 'title';
    title.textContent = element.title;
    // Description
    const desc = document.createElement('p');
    desc.id = 'desc';
    desc.textContent = element.description;
    // Due date
    const due = document.createElement('div');
    due.className = 'todo-due-date';
    if (element.dueDate) due.textContent = `Due: ${formatDueDate(element.dueDate)}`;
    // Timestamps
    const timestamps = document.createElement('div');
    timestamps.className = 'todo-timestamp';
    timestamps.textContent = `Created: ${new Date(element.createdAt).toLocaleString()} | Updated: ${new Date(element.updatedAt).toLocaleString()}`;
    // Actions
    const actions = document.createElement('div');
    actions.className = 'todo-actions';
    // Details
    const detailsBtn = document.createElement('button');
    detailsBtn.className = 'todo-btn details';
    detailsBtn.textContent = 'Details';
    detailsBtn.onclick = () => openDetailsModal(element.id);
    // Edit
    const editBtn = document.createElement('button');
    editBtn.className = 'todo-btn edit';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => openEditModal(element);
    // Delete
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'todo-btn delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.onclick = () => confirmDelete(element.id);
    // Toggle Complete
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'todo-btn toggle';
    toggleBtn.textContent = element.completed ? 'Mark Active' : 'Mark Complete';
    toggleBtn.onclick = () => toggleComplete(element.id);
    actions.append(detailsBtn, editBtn, deleteBtn, toggleBtn);
    // Assemble card
    card.append(badge, prBadge, title, desc);
    if (element.dueDate) card.append(due);
    card.append(timestamps, actions);
    document.querySelector('.outputData').appendChild(card);
  });
  updateFilterSortFeedback();
}

function openCreateModal() {
  isEditMode = false;
  editingTodoId = null;
  document.getElementById('modal-title').textContent = 'Add To-Do';
  document.getElementById('save-edit-btn').textContent = 'Add';
  document.getElementById('edit-title').value = '';
  document.getElementById('edit-desc').value = '';
  document.getElementById('edit-due-date').value = '';
  document.getElementById('edit-priority').value = '';
  clearTodoModalError();
  document.getElementById('edit-completed').checked = false;
  document.getElementById('completed-checkbox-field').style.display = 'none';
  const modal = document.getElementById('edit-modal');
  modal.setAttribute('aria-hidden', 'false');
  modal.style.display = 'flex';
  setTimeout(() => document.getElementById('edit-title').focus(), 100);
}

function openEditModal(todo) {
  isEditMode = true;
  editingTodoId = todo.id;
  document.getElementById('modal-title').textContent = 'Edit To-Do';
  document.getElementById('save-edit-btn').textContent = 'Save';
  document.getElementById('edit-title').value = todo.title;
  document.getElementById('edit-desc').value = todo.description;
  document.getElementById('edit-due-date').value = todo.dueDate || '';
  document.getElementById('edit-priority').value = todo.priority || 'Medium';
  clearTodoModalError();
  document.getElementById('edit-completed').checked = todo.completed;
  document.getElementById('completed-checkbox-field').style.display = '';
  const modal = document.getElementById('edit-modal');
  modal.setAttribute('aria-hidden', 'false');
  modal.style.display = 'flex';
  setTimeout(() => document.getElementById('edit-title').focus(), 100);
}

function showDetailsState(state) {
  document.getElementById('details-loading').style.display = state === 'loading' ? 'block' : 'none';
  document.getElementById('details-body').style.display = state === 'body' ? 'block' : 'none';
  document.getElementById('details-not-found').style.display = state === 'not-found' ? 'block' : 'none';
  document.getElementById('details-error').style.display = state === 'error' ? 'block' : 'none';
}

function openDetailsModal(todoId) {
  activeTodoDetailsId = todoId;
  lastFocusedElement = document.activeElement;
  const modal = document.getElementById('details-modal');
  modal.setAttribute('aria-hidden', 'false');
  modal.style.display = 'flex';
  document.getElementById('details-modal-title').textContent = 'Todo Details';
  showDetailsState('loading');
  document.getElementById('details-close').focus();
  fetchWithAuth(`${API_BASE}/todos/${encodeURIComponent(todoId)}`)
    .then(resp => {
      if (activeTodoDetailsId !== todoId) return null;
      if (resp.status === 401) {
        closeDetailsModal();
        clearAuth();
        showAuthModal(false);
        return null;
      }
      if (resp.status === 404) { renderTodoDetailsNotFound(); return null; }
      if (!resp.ok) { renderTodoDetailsError('Failed to load todo details.'); return null; }
      return resp.json().then(todo => {
        if (activeTodoDetailsId === todoId) renderTodoDetails(todo);
      });
    })
    .catch(() => {
      if (activeTodoDetailsId === todoId) renderTodoDetailsError('Network error while loading details.');
    });
}

function renderTodoDetails(todo) {
  document.getElementById('details-modal-title').textContent = todo.title ? `Todo Details: ${todo.title}` : `Todo Details (#${todo.id})`;
  document.getElementById('details-title').textContent = todo.title || '-';
  document.getElementById('details-description').textContent = todo.description || '-';
  document.getElementById('details-completed').textContent = todo.completed ? 'Completed' : 'Active';
  document.getElementById('details-createdAt').textContent = todo.createdAt ? new Date(todo.createdAt).toLocaleString() : '-';
  document.getElementById('details-updatedAt').textContent = todo.updatedAt ? new Date(todo.updatedAt).toLocaleString() : '-';
  const dueRow = document.getElementById('details-dueDate-row');
  dueRow.style.display = todo.dueDate ? '' : 'none';
  document.getElementById('details-dueDate').textContent = todo.dueDate ? formatDueDate(todo.dueDate) : '';
  showDetailsState('body');
}

function renderTodoDetailsNotFound() {
  showDetailsState('not-found');
}

function renderTodoDetailsError(message) {
  document.getElementById('details-error-message').textContent = message;
  showDetailsState('error');
}

function closeDetailsModal() {
  const modal = document.getElementById('details-modal');
  modal.setAttribute('aria-hidden', 'true');
  modal.style.display = 'none';
  activeTodoDetailsId = null;
  if (lastFocusedElement && document.body.contains(lastFocusedElement) && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
  lastFocusedElement = null;
}

// --- AUTH LOGIC ---
// Session-first, then localStorage fallback (backward compatible with legacy persisted logins)
const getStoredAuthItem = key => sessionStorage.getItem(key) || localStorage.getItem(key);
const AUTH_KEYS = ['token', 'name', 'email'];
const setAuthStorage = (rememberMe, token, name, email) => {
  const target = rememberMe ? localStorage : sessionStorage;
  const other = rememberMe ? sessionStorage : localStorage;
  AUTH_KEYS.forEach(k => other.removeItem(k));
  target.setItem('token', token);
  target.setItem('name', name);
  target.setItem('email', email);
};
let authToken = getStoredAuthItem('token') || null;
let currentName = getStoredAuthItem('name') || null;
let currentEmail = getStoredAuthItem('email') || null;

function showAuthModal(isSignup = false) {
  document.getElementById('auth-modal-title').textContent = isSignup ? 'Sign Up' : 'Login';
  document.getElementById('auth-submit-btn').textContent = isSignup ? 'Sign Up' : 'Login';
  document.getElementById('auth-toggle-link').textContent = isSignup ? 'Already have an account? Login' : "Don't have an account? Sign up";
  document.getElementById('auth-error').style.display = 'none';
  document.getElementById('auth-name-field').style.display = isSignup ? '' : 'none';
  document.getElementById('auth-remember-field').style.display = isSignup ? 'none' : '';
  document.getElementById('auth-remember').checked = false;
  document.getElementById('auth-name').value = '';
  document.getElementById('auth-email').value = '';
  document.getElementById('auth-password').value = '';
  document.getElementById('auth-modal').setAttribute('aria-hidden', 'false');
  document.getElementById('auth-modal').style.display = 'flex';
  setTimeout(() => document.getElementById(isSignup ? 'auth-name' : 'auth-email').focus(), 100);
  document.body.classList.add('modal-open');
  window.isSignupMode = isSignup;
}
function closeAuthModal() {
  document.getElementById('auth-modal').setAttribute('aria-hidden', 'true');
  document.getElementById('auth-modal').style.display = 'none';
  document.body.classList.remove('modal-open');
}
function setAuth(token, name, email, rememberMe = false) {
  authToken = token;
  currentName = name;
  currentEmail = email;
  setAuthStorage(rememberMe, token, name, email);
  document.getElementById('logout-btn').style.display = '';
  document.getElementById('add-todo-btn').style.display = '';
  document.querySelector('.outputData').style.display = '';
  document.getElementById('user-info').textContent = `${name} (${email})`;
  closeAuthModal();
  fetchAndRenderTodos();
}
function showAuthButtons() {
  const loginBtn = document.getElementById('login-btn');
  const registerBtn = document.getElementById('register-btn');
  loginBtn.style.display = '';
  registerBtn.style.display = '';
  document.getElementById('logout-btn').style.display = 'none';
  document.getElementById('add-todo-btn').style.display = 'none';
  document.querySelector('.outputData').style.display = 'none';
  // Always attach listeners when showing
  loginBtn.onclick = function() {
    console.log('Login button clicked');
    showAuthModal(false);
  };
  registerBtn.onclick = function() {
    console.log('Register button clicked');
    showAuthModal(true);
  };
}
function hideAuthButtons() {
  document.getElementById('login-btn').style.display = 'none';
  document.getElementById('register-btn').style.display = 'none';
  document.getElementById('logout-btn').style.display = '';
  document.getElementById('add-todo-btn').style.display = '';
  document.querySelector('.outputData').style.display = '';
}
function clearAuth() {
  authToken = null;
  currentName = null;
  currentEmail = null;
  AUTH_KEYS.forEach(k => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
  document.getElementById('user-info').textContent = '';
  showAuthButtons();
}
function checkAuth() {
  if (!authToken) {
    clearAuth();
    showAuthModal(false);
    return false;
  }
  hideAuthButtons();
  return true;
}

// --- Modify fetches to use authToken ---
function fetchWithAuth(url, options = {}) {
  options.headers = options.headers || {};
  if (authToken) options.headers['Authorization'] = authToken;
  options.mode = 'cors';
  return fetch(url, options);
}

// --- Update fetchAndRenderTodos to use fetchWithAuth and checkAuth ---
function fetchAndRenderTodos() {
  if (!checkAuth()) return;
  setLoading(true);
  let url = `${API_BASE}/todos?filter=${encodeURIComponent(currentFilter)}&sort=${encodeURIComponent(currentSort)}`;
  if (currentSearch) url += `&search=${encodeURIComponent(currentSearch)}`;
  fetchWithAuth(url)
    .then(resp => {
      if (resp.status === 401) { clearAuth(); showAuthModal(false); return []; }
      console.log(resp);
      return resp.json();
    })
    .then(renderTodos)
    .catch(err => alert(err.message));
}

document.addEventListener('DOMContentLoaded', function() {
  // Always set up these listeners first
  document.getElementById('login-btn').onclick = function() {
    console.log('Login button clicked');
    showAuthModal(false);
  };
  document.getElementById('register-btn').onclick = function() {
    console.log('Register button clicked');
    showAuthModal(true);
  };
  document.getElementById('add-todo-btn').onclick = openCreateModal;
  document.getElementById('close-modal').onclick = closeEditModal;
  // Remove the onclick handler for save-edit-btn
  document.getElementById('save-edit-btn').onclick = null;
  // Add onsubmit handler for todo-form
  document.getElementById('todo-form').onsubmit = function(e) {
    e.preventDefault();
    const title = document.getElementById('edit-title').value;
    const description = document.getElementById('edit-desc').value;
    const completed = document.getElementById('edit-completed').checked;
    const dueDate = document.getElementById('edit-due-date').value;
    const priority = document.getElementById('edit-priority').value;
    if (!title || !description) {
      // Optionally show a message in the UI, but do not use alert
      return;
    }
    clearTodoModalError();
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      showTodoModalError('Invalid due date. Expected a valid date in YYYY-MM-DD format.', 'dueDate');
      return;
    }
    const isUpdate = isEditMode && editingTodoId;
    const url = isUpdate ? `${API_BASE}/todos/${editingTodoId}` : `${API_BASE}/todos`;
    const payload = isUpdate
      ? { title, description, completed, dueDate, priority: priority || undefined }
      : { title, description, completed: false, dueDate, priority: priority || undefined };
    let saved = false;
    setLoading(true);
    fetchWithAuth(url, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(async resp => {
        if (resp.status === 401) {
          closeEditModal();
          clearAuth();
          showAuthModal(false);
          return;
        }
        if (!resp.ok) {
          let data = null;
          const contentType = resp.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            try { data = await resp.json(); } catch (_) { /* fall back to generic message */ }
          }
          showTodoModalError((data && data.error) || 'Failed to save todo.', data && data.field);
          return;
        }
        saved = true;
        closeEditModal();
        fetchAndRenderTodos();
      })
      .catch(err => {
        console.error(err);
        showTodoModalError('Network error. Failed to save todo.');
      })
      .finally(() => {
        if (!saved) renderTodos(currentTodos);
        setLoading(false);
      });
  };
  document.getElementById('search-input').oninput = function(e) {
    currentSearch = e.target.value;
    fetchAndRenderTodos();
  };
  document.getElementById('filter-select').onchange = function(e) {
    currentFilter = e.target.value;
    fetchAndRenderTodos();
  };
  document.getElementById('sort-select').onchange = function(e) {
    currentSort = e.target.value;
    fetchAndRenderTodos();
  };
  // Clear search button
  const searchInput = document.getElementById('search-input');
  const clearBtn = document.createElement('button');
  clearBtn.textContent = '×';
  clearBtn.className = 'todo-btn';
  clearBtn.style.marginLeft = '0.5em';
  clearBtn.style.fontSize = '1.2em';
  clearBtn.title = 'Clear search';
  clearBtn.onclick = function() {
    searchInput.value = '';
    currentSearch = '';
    fetchAndRenderTodos();
  };
  searchInput.parentNode.insertBefore(clearBtn, searchInput.nextSibling);
  // Clear filters button
  document.getElementById('clear-filters-btn').onclick = function() {
    currentSearch = '';
    currentFilter = 'all';
    currentSort = 'createdAt';
    document.getElementById('search-input').value = '';
    document.getElementById('filter-select').value = 'all';
    document.getElementById('sort-select').value = 'createdAt';
    fetchAndRenderTodos();
  };
  // Initial load
  fetchAndRenderTodos();
  // Hide todo UI if not logged in
  if (!authToken) {
    showAuthButtons();
    showAuthModal(false);
  } else {
    hideAuthButtons();
  }
  // Auth modal logic
  document.getElementById('auth-toggle-link').onclick = function() {
    showAuthModal(!window.isSignupMode);
  };
  document.getElementById('auth-form').onsubmit = function(e) {
    e.preventDefault();
    const isSignup = window.isSignupMode;
    const name = isSignup ? document.getElementById('auth-name').value.trim() : undefined;
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    if (isSignup && (!name || !email || !password)) {
      document.getElementById('auth-error').textContent = 'Name, email, and password required.';
      document.getElementById('auth-error').style.display = 'block';
      return;
    }
    if (!isSignup && (!email || !password)) {
      document.getElementById('auth-error').textContent = 'Email and password required.';
      document.getElementById('auth-error').style.display = 'block';
      return;
    }
    const rememberMe = !isSignup && document.getElementById('auth-remember').checked;
    fetch(`${API_BASE}/${isSignup ? 'signup' : 'login'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isSignup ? { name, email, password } : { email, password, rememberMe })
    })
      .then(resp => resp.json().then(data => ({ status: resp.status, data })))
      .then(({ status, data }) => {
        if (status === 200 || status === 201) {
          if (isSignup) {
            showAuthModal(false);
            document.getElementById('auth-error').textContent = 'Signup successful! Please login.';
            document.getElementById('auth-error').style.display = 'block';
          } else {
            setAuth(data.token, data.name, data.email, rememberMe);
          }
        } else {
          document.getElementById('auth-error').textContent = data.error || 'Authentication failed.';
          document.getElementById('auth-error').style.display = 'block';
        }
      })
      .catch(() => {
        document.getElementById('auth-error').textContent = 'Network error.';
        document.getElementById('auth-error').style.display = 'block';
      });
  };
  // Remove the old onclick handler for auth-submit-btn
  document.getElementById('auth-submit-btn').onclick = null;
  // Logout
  document.getElementById('logout-btn').onclick = function() {
    const finish = () => {
      clearAuth();
      showAuthModal(false);
    };
    fetchWithAuth(`${API_BASE}/logout`, { method: 'POST' })
      .catch(() => {})
      .then(finish);
  };
  // Details modal controls
  const detailsClose = document.getElementById('details-close');
  detailsClose.onclick = closeDetailsModal;
  detailsClose.onkeydown = function(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      closeDetailsModal();
    }
  };
  document.getElementById('details-back').onclick = closeDetailsModal;
  document.getElementById('details-back-from-not-found').onclick = closeDetailsModal;
  document.getElementById('details-back-from-error').onclick = closeDetailsModal;
  // Single outside-click / Escape handler for all modals (edit, auth, details)
  window.onclick = function(event) {
    const target = event.target;
    const detailsModal = document.getElementById('details-modal');
    const onDetailsOverlay = target === detailsModal || (target.classList.contains('modal-overlay') && target.parentElement === detailsModal);
    if (target === document.getElementById('edit-modal')) closeEditModal();
    if (target === document.getElementById('auth-modal')) closeAuthModal();
    if (onDetailsOverlay) closeDetailsModal();
  };
  window.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    if (document.getElementById('details-modal').style.display === 'flex') return closeDetailsModal();
    if (document.getElementById('edit-modal').style.display === 'flex') return closeEditModal();
    if (document.getElementById('auth-modal').style.display === 'flex') return closeAuthModal();
  });
  // Restore user info in header if logged in
  const token = getStoredAuthItem('token');
  const name = getStoredAuthItem('name');
  const email = getStoredAuthItem('email');
  if (token && name && email) {
    document.getElementById('user-info').textContent = `${name} (${email})`;
  }
});

function closeEditModal() {
  clearTodoModalError();
  document.getElementById('edit-modal').setAttribute('aria-hidden', 'true');
  document.getElementById('edit-modal').style.display = 'none';
  editingTodoId = null;
}

function toggleComplete(id) {
  setLoading(true);
  fetchWithAuth(`${API_BASE}/todos/${id}/toggle`, { method: 'PATCH' })
    .then(resp => {
      if (!resp.ok) throw new Error('Failed to toggle todo.');
      return resp.json();
    })
    .then(fetchAndRenderTodos)
    .catch(err => alert(err.message));
}

function updateFilterSortFeedback() {
  // Optionally, show current filter/sort/search as a banner or below the top bar
  let feedback = document.getElementById('filter-sort-feedback');
  if (!feedback) {
    feedback = document.createElement('div');
    feedback.id = 'filter-sort-feedback';
    feedback.style.textAlign = 'center';
    feedback.style.margin = '0.5em 0 0.5em 0';
    feedback.style.fontSize = '1em';
    const topBar = document.querySelector('.top-bar');
    if (topBar) {
      topBar.after(feedback);
    } else {
      // Fallback: append to main content if .top-bar does not exist
      document.querySelector('.main-content').appendChild(feedback);
    }
  }
  let msg = '';
  if (currentSearch) msg += `Search: "${currentSearch}"`;
  if (currentFilter !== 'all') msg += (msg ? ' | ' : '') + `Filter: ${currentFilter.charAt(0).toUpperCase() + currentFilter.slice(1)}`;
  if (currentSort) msg += (msg ? ' | ' : '') + `Sort: ${document.getElementById('sort-select').selectedOptions[0].text}`;
  feedback.textContent = msg;
  feedback.style.display = msg ? 'block' : 'none';
}

function confirmDelete(id) {
  if (!confirm('Are you sure you want to delete this todo?')) return;
  setLoading(true);
  fetchWithAuth(`${API_BASE}/todos/${id}`, { method: 'DELETE' })
    .then(resp => {
      if (!resp.ok) throw new Error('Failed to delete todo.');
      return resp.json();
    })
    .then(fetchAndRenderTodos)
    .catch(err => alert(err.message));
}
