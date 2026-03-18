/* ============================================================
   PortfolioMaker — script.js
   Handles: Auth, Dashboard, Live Preview, Portfolio Rendering
   ============================================================ */

/* ============================================================
   UTILITY HELPERS
   ============================================================ */

/** Safely get item from localStorage (returns parsed object or null) */
function lsGet(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

/** Save item to localStorage (auto-stringifies) */
function lsSet(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

/** Returns first letter of a name for avatar initials */
function initials(name) {
  if (!name) return '?';
  return name.trim().split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

/** Generate a random skill percentage (60–95) for visual variety */
function skillPercent(index) {
  const values = [92, 85, 78, 88, 72, 95, 80, 68, 90, 75];
  return values[index % values.length];
}

/* ============================================================
   AUTH — Login & Logout
   ============================================================ */

/**
 * Called when user clicks "Sign In" on login.html
 * Validates credentials against localStorage or default demo account
 */
function handleLogin() {
  const email    = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const errorEl  = document.getElementById('login-error');

  // Basic validation
  if (!email || !password) {
    showError(errorEl, 'Please enter your email and password.');
    return;
  }

  // Check if a registered account exists
  const savedUser = lsGet('pm_user');

  if (savedUser && savedUser.email === email && savedUser.password === password) {
    // Valid existing user
    lsSet('pm_session', { email, name: savedUser.name || email.split('@')[0] });
    window.location.href = 'dashboard.html';
    return;
  }

  // Allow demo login
  if (email === 'demo@portfolio.com' && password === 'demo123') {
    lsSet('pm_session', { email, name: 'Demo User' });
    window.location.href = 'dashboard.html';
    return;
  }

  showError(errorEl, 'Invalid credentials. Try demo@portfolio.com / demo123, or register first.');
}

/**
 * Register a new user using the same form — saves to localStorage
 */
function handleRegister() {
  const email    = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const errorEl  = document.getElementById('login-error');

  if (!email || !password) {
    showError(errorEl, 'Enter an email and password to register.');
    return;
  }
  if (password.length < 6) {
    showError(errorEl, 'Password must be at least 6 characters.');
    return;
  }

  // Save new user
  lsSet('pm_user', { email, password, name: email.split('@')[0] });
  lsSet('pm_session', { email, name: email.split('@')[0] });

  // Show success briefly then redirect
  const el = document.getElementById('login-error');
  el.style.display = 'block';
  el.style.background = 'rgba(92,176,138,0.12)';
  el.style.borderColor = '#5cb08a';
  el.style.color = '#5cb08a';
  el.textContent = 'Account created! Redirecting...';
  setTimeout(() => { window.location.href = 'dashboard.html'; }, 900);
}

/**
 * Quick demo login shortcut
 */
function handleDemo() {
  lsSet('pm_session', { email: 'demo@portfolio.com', name: 'Demo User' });
  window.location.href = 'dashboard.html';
}

/**
 * Show an error message in the error element
 */
function showError(el, msg) {
  el.textContent = msg;
  el.style.display = 'block';
  el.style.background = 'rgba(224,108,117,0.12)';
  el.style.borderColor = '#e06c75';
  el.style.color = '#e06c75';
}

/**
 * Toggle password visibility
 */
function togglePw() {
  const pwInput = document.getElementById('password');
  pwInput.type = pwInput.type === 'password' ? 'text' : 'password';
}

/**
 * Logout — clears session and redirects to login
 */
function logout() {
  localStorage.removeItem('pm_session');
  window.location.href = 'login.html';
}

/**
 * Guard: redirect to login if not authenticated
 */
function requireAuth() {
  const session = lsGet('pm_session');
  if (!session) {
    window.location.href = 'login.html';
    return null;
  }
  return session;
}

/* ============================================================
   DASHBOARD — State & Template
   ============================================================ */

// Active template name (persisted to localStorage)
let activeTemplate = lsGet('pm_active_template') || 'minimal';
// Project counter for unique IDs
let projectCounter = 0;

/**
 * Select a portfolio template and update UI
 */
function selectTemplate(cardEl, templateName) {
  // Remove active class from all cards
  document.querySelectorAll('.template-card').forEach(c => c.classList.remove('active'));
  // Add active to clicked
  cardEl.classList.add('active');
  activeTemplate = templateName;
  lsSet('pm_active_template', templateName);

  // Update the badge in preview panel
  const badge = document.getElementById('active-template-badge');
  if (badge) badge.textContent = templateName;

  // Re-render preview
  livePreview();
}

/**
 * Add a new project entry row in the editor
 */
function addProject() {
  const list = document.getElementById('projects-list');
  projectCounter++;
  const id = `proj-${projectCounter}`;

  const div = document.createElement('div');
  div.classList.add('project-entry');
  div.id = id;
  div.innerHTML = `
    <button class="remove-btn" onclick="removeProject('${id}')" title="Remove project">✕</button>
    <input type="text" placeholder="Project Title" class="proj-title" oninput="livePreview()"/>
    <input type="text" placeholder="Short description" class="proj-desc" oninput="livePreview()"/>
    <input type="text" placeholder="Link (optional, e.g. github.com/you/project)" class="proj-link" oninput="livePreview()"/>
  `;
  list.appendChild(div);
  livePreview();
}

/**
 * Remove a project entry
 */
function removeProject(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
  livePreview();
}

/**
 * Collect all project data from the form
 */
function collectProjects() {
  const entries = document.querySelectorAll('.project-entry');
  return Array.from(entries).map(e => ({
    title: e.querySelector('.proj-title')?.value.trim() || '',
    desc:  e.querySelector('.proj-desc')?.value.trim()  || '',
    link:  e.querySelector('.proj-link')?.value.trim()  || ''
  })).filter(p => p.title); // Only include projects with a title
}

/**
 * Collect all form data into a portfolio object
 */
function collectFormData() {
  return {
    name:     (document.getElementById('f-name')?.value   || '').trim(),
    bio:      (document.getElementById('f-bio')?.value    || '').trim(),
    skills:   (document.getElementById('f-skills')?.value || '').trim(),
    projects: collectProjects(),
    template: activeTemplate,
    savedAt:  new Date().toLocaleString()
  };
}

/**
 * Populate the form with a saved portfolio object
 */
function populateForm(data) {
  document.getElementById('f-name').value   = data.name   || '';
  document.getElementById('f-bio').value    = data.bio    || '';
  document.getElementById('f-skills').value = data.skills || '';

  // Clear existing projects and re-add
  document.getElementById('projects-list').innerHTML = '';
  projectCounter = 0;
  (data.projects || []).forEach(p => {
    addProject();
    const lastEntry = document.querySelector('.project-entry:last-child');
    if (lastEntry) {
      lastEntry.querySelector('.proj-title').value = p.title || '';
      lastEntry.querySelector('.proj-desc').value  = p.desc  || '';
      lastEntry.querySelector('.proj-link').value  = p.link  || '';
    }
  });

  // Set template
  if (data.template) {
    activeTemplate = data.template;
    lsSet('pm_active_template', activeTemplate);
    document.querySelectorAll('.template-card').forEach(c => {
      c.classList.toggle('active', c.dataset.template === activeTemplate);
    });
    const badge = document.getElementById('active-template-badge');
    if (badge) badge.textContent = activeTemplate;
  }

  livePreview();
}

/**
 * Clear the form back to empty state
 */
function clearForm() {
  document.getElementById('f-name').value   = '';
  document.getElementById('f-bio').value    = '';
  document.getElementById('f-skills').value = '';
  document.getElementById('projects-list').innerHTML = '';
  projectCounter = 0;
  livePreview();
}

/* ============================================================
   DASHBOARD — Save & History
   ============================================================ */

/**
 * Save the current form data to localStorage history
 */
function savePortfolio() {
  const data = collectFormData();
  if (!data.name) {
    alert('Please enter at least a name before saving.');
    return;
  }

  // Always save as "current" so portfolio.html can read it
  lsSet('pm_current', data);

  // Get existing history
  const history = lsGet('pm_history') || [];

  // Check if an entry with this name already exists — update it
  const existingIdx = history.findIndex(h => h.name.toLowerCase() === data.name.toLowerCase());
  if (existingIdx > -1) {
    history[existingIdx] = data; // update
  } else {
    history.unshift(data); // add to front
  }

  // Keep max 20 entries
  if (history.length > 20) history.pop();

  lsSet('pm_history', history);
  renderHistory();

  // Visual feedback
  const btn = document.querySelector('.form-actions .btn-primary');
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = '✓ Saved!';
    btn.style.background = '#5cb08a';
    setTimeout(() => {
      btn.textContent = orig;
      btn.style.background = '';
    }, 1500);
  }
}

/**
 * Render the saved portfolios history list
 */
function renderHistory() {
  const history  = lsGet('pm_history') || [];
  const listEl   = document.getElementById('history-list');
  const countEl  = document.getElementById('history-count');
  if (!listEl) return;

  countEl.textContent = `${history.length} saved`;

  if (history.length === 0) {
    listEl.innerHTML = '<p class="empty-history">No saved portfolios yet. Save one above to see it here.</p>';
    return;
  }

  listEl.innerHTML = history.map((item, idx) => `
    <div class="history-item" onclick="loadHistory(${idx})">
      <div>
        <div class="history-item-name">${escapeHtml(item.name)}</div>
        <div class="history-item-meta">${item.savedAt || ''} • ${(item.projects || []).length} project(s)</div>
      </div>
      <span class="history-item-tmpl">${item.template || 'minimal'}</span>
      <button class="delete-history-btn" onclick="deleteHistory(event, ${idx})" title="Delete">✕</button>
    </div>
  `).join('');
}

/**
 * Load a history entry into the form
 */
function loadHistory(idx) {
  const history = lsGet('pm_history') || [];
  if (history[idx]) {
    populateForm(history[idx]);
    lsSet('pm_current', history[idx]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

/**
 * Delete a history entry
 */
function deleteHistory(event, idx) {
  event.stopPropagation(); // Prevent loading the item when deleting
  const history = lsGet('pm_history') || [];
  history.splice(idx, 1);
  lsSet('pm_history', history);
  renderHistory();
}

/* ============================================================
   LIVE PREVIEW — Dashboard right panel
   ============================================================ */

/**
 * Called on every input change — renders a mini preview
 */
function livePreview() {
  const frame = document.getElementById('preview-frame');
  if (!frame) return;

  const data = collectFormData();

  if (!data.name && !data.bio && !data.skills) {
    frame.innerHTML = `
      <div class="preview-empty">
        <div class="empty-icon">✦</div>
        <p>Start typing to see your portfolio come alive</p>
      </div>`;
    return;
  }

  frame.innerHTML = buildPortfolioHTML(data);

  // Trigger skill bar animations
  setTimeout(() => {
    frame.querySelectorAll('.skill-bar-fill, .card-skill-fill, .sb-skill-fill').forEach(bar => {
      bar.style.width = bar.dataset.pct + '%';
    });
  }, 50);
}

/* ============================================================
   PORTFOLIO HTML BUILDER — shared by preview + portfolio page
   ============================================================ */

/**
 * Master function: returns HTML string for the portfolio
 * based on chosen template
 */
function buildPortfolioHTML(data) {
  const template = data.template || 'minimal';
  const skills   = parseSkills(data.skills);
  const projects = data.projects || [];

  switch (template) {
    case 'card':    return buildCardTemplate(data, skills, projects);
    case 'sidebar': return buildSidebarTemplate(data, skills, projects);
    default:        return buildMinimalTemplate(data, skills, projects);
  }
}

/** Parse comma-separated skills into an array */
function parseSkills(skillStr) {
  if (!skillStr) return [];
  return skillStr.split(',').map(s => s.trim()).filter(Boolean);
}

/** Escape HTML to prevent XSS */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

/* ---- MINIMAL TEMPLATE ---- */
function buildMinimalTemplate(data, skills, projects) {
  const nameWords = (data.name || 'Your Name').split(' ');
  const firstWord = escapeHtml(nameWords[0]);
  const restWords = escapeHtml(nameWords.slice(1).join(' '));

  const skillsHTML = skills.length > 0 ? `
    <div class="min-section">
      <div class="min-section-title">Skills</div>
      <div class="skill-list">
        ${skills.map((s, i) => {
          const pct = skillPercent(i);
          return `
          <div class="skill-item">
            <div class="skill-item-label">
              <span>${escapeHtml(s)}</span>
              <span>${pct}%</span>
            </div>
            <div class="skill-bar-bg">
              <div class="skill-bar-fill" data-pct="${pct}" style="width:${pct}%"></div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>` : '';

  const projectsHTML = projects.length > 0 ? `
    <div class="min-section">
      <div class="min-section-title">Projects</div>
      <div class="project-cards">
        ${projects.map(p => `
          <div class="project-card-min">
            <h4>${escapeHtml(p.title)}</h4>
            <p>${escapeHtml(p.desc || 'No description provided.')}</p>
            ${p.link ? `<a href="${escapeHtml(p.link)}" class="project-link" target="_blank">↗ View Project</a>` : ''}
          </div>`).join('')}
      </div>
    </div>` : '';

  return `
    <div class="tmpl-minimal-view">
      <div class="min-hero">
        <div class="min-name"><span>${firstWord}</span>${restWords ? ' ' + restWords : ''}</div>
        <p class="min-bio">${escapeHtml(data.bio || 'Add your bio in the editor.')}</p>
      </div>
      ${skillsHTML}
      ${projectsHTML}
    </div>`;
}

/* ---- CARD GRID TEMPLATE ---- */
function buildCardTemplate(data, skills, projects) {
  const name = data.name || 'Your Name';

  const skillsHTML = skills.length > 0 ? `
    <div class="card-section">
      <div class="card-section-title">Skills & Technologies</div>
      <div class="card-skill-grid">
        ${skills.map((s, i) => {
          const pct = skillPercent(i);
          return `
          <div class="card-skill-item">
            <div class="card-skill-name">${escapeHtml(s)}</div>
            <div class="card-skill-bar">
              <div class="card-skill-fill" data-pct="${pct}" style="width:${pct}%"></div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>` : '';

  const projectsHTML = projects.length > 0 ? `
    <div class="card-section">
      <div class="card-section-title">Featured Projects</div>
      <div class="card-project-grid">
        ${projects.map((p, i) => `
          <div class="card-project-item">
            <div class="card-project-number">Project ${String(i+1).padStart(2,'0')}</div>
            <h4>${escapeHtml(p.title)}</h4>
            <p>${escapeHtml(p.desc || 'No description provided.')}</p>
            ${p.link ? `<a href="${escapeHtml(p.link)}" class="project-link" target="_blank">↗ View Project</a>` : ''}
          </div>`).join('')}
      </div>
    </div>` : '';

  return `
    <div class="tmpl-card-view">
      <div class="card-hero">
        <div class="card-hero-avatar">${initials(name)}</div>
        <div class="card-hero-info">
          <h1>${escapeHtml(name)}</h1>
          <p>${escapeHtml(data.bio || 'Add your bio in the editor.')}</p>
        </div>
      </div>
      ${skillsHTML}
      ${projectsHTML}
    </div>`;
}

/* ---- SIDEBAR TEMPLATE ---- */
function buildSidebarTemplate(data, skills, projects) {
  const name = data.name || 'Your Name';

  const skillsHTML = skills.length > 0 ? `
    <div>
      <div class="sb-section-title">Skills</div>
      <div class="sb-skill-list">
        ${skills.map((s, i) => {
          const pct = skillPercent(i);
          return `
          <div>
            <div class="sb-skill-name">${escapeHtml(s)}</div>
            <div class="sb-skill-bar">
              <div class="sb-skill-fill" data-pct="${pct}" style="width:${pct}%"></div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>` : '';

  const projectsHTML = projects.length > 0 ? `
    <div class="sb-project-list">
      ${projects.map(p => `
        <div class="sb-project-item">
          <h4>${escapeHtml(p.title)}</h4>
          <p>${escapeHtml(p.desc || 'No description provided.')}</p>
          ${p.link ? `<a href="${escapeHtml(p.link)}" class="project-link" target="_blank">↗ View Project</a>` : ''}
        </div>`).join('')}
    </div>` : '<p style="color: var(--clr-muted); font-size:0.9rem;">No projects added yet.</p>';

  return `
    <div class="tmpl-sidebar-view">
      <div class="sidebar-left">
        <div>
          <div class="sb-avatar">${initials(name)}</div>
        </div>
        <div>
          <div class="sb-name">${escapeHtml(name)}</div>
          <p class="sb-bio">${escapeHtml(data.bio || 'Add your bio in the editor.')}</p>
        </div>
        ${skillsHTML}
      </div>
      <div class="sidebar-right">
        <div class="sb-projects-title">Featured Projects</div>
        ${projectsHTML}
      </div>
    </div>`;
}

/* ============================================================
   PORTFOLIO PAGE — Full display
   ============================================================ */

/**
 * Render the full portfolio on portfolio.html
 */
function renderPortfolioPage() {
  const root = document.getElementById('portfolio-root');
  if (!root) return;

  const data = lsGet('pm_current');

  if (!data || !data.name) {
    root.innerHTML = `
      <div class="no-portfolio">
        <div class="no-port-icon">✦</div>
        <h2>No portfolio yet</h2>
        <p>Go to the Workspace, fill in your details and save your portfolio.</p>
        <a href="dashboard.html" class="btn-primary" style="display:inline-block;">Go to Workspace →</a>
      </div>`;
    return;
  }

  root.innerHTML = buildPortfolioHTML(data);

  // Animate skill bars after render
  setTimeout(() => {
    root.querySelectorAll('.skill-bar-fill, .card-skill-fill, .sb-skill-fill').forEach(bar => {
      bar.style.transition = 'width 1.1s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
      bar.style.width = bar.dataset.pct + '%';
    });
  }, 100);
}

/* ============================================================
   PAGE INIT — runs on every page load
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  const page = window.location.pathname.split('/').pop();

  /* ---- LOGIN PAGE ---- */
  if (page === 'login.html' || page === '') {
    // If already logged in, redirect to dashboard
    if (lsGet('pm_session')) {
      window.location.href = 'dashboard.html';
    }
    // Allow Enter key to submit login
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter') handleLogin();
    });
    return;
  }

  /* ---- PROTECTED PAGES (dashboard + portfolio) ---- */
  const session = requireAuth();
  if (!session) return; // redirects to login

  // Show username in navbar
  const navUser = document.getElementById('nav-username');
  if (navUser) navUser.textContent = session.name || session.email;

  /* ---- DASHBOARD PAGE ---- */
  if (page === 'dashboard.html') {
    // Set correct template card as active
    document.querySelectorAll('.template-card').forEach(c => {
      c.classList.toggle('active', c.dataset.template === activeTemplate);
    });
    const badge = document.getElementById('active-template-badge');
    if (badge) badge.textContent = activeTemplate;

    // Load last saved portfolio into the form
    const current = lsGet('pm_current');
    if (current) populateForm(current);
    else livePreview(); // show empty preview

    renderHistory();
    return;
  }

  /* ---- PORTFOLIO PAGE ---- */
  if (page === 'portfolio.html') {
    renderPortfolioPage();
    return;
  }
});
