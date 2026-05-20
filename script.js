const state = {
  repo: '',

  board: {
    open: [],
    'in-review': [],
    closed: []
  },

  page: {
    open: 1,
    closed: 1
  },

  perPage: 10,

  hasMore: {
    open: false,
    closed: false
  },

  loading: false,
  dragId: null
};

/* UTILS */

function $(id) {
  return document.getElementById(id);
}

function showToast(type, title, msg) {
  const icons = {
    error: 'fa-circle-exclamation',
    warn:  'fa-triangle-exclamation',
    success: 'fa-circle-check',
    info:  'fa-circle-info'
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i class="fa-solid ${icons[type]} toast-icon"></i>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${msg}</div>
    </div>
  `;

  $('toastContainer').appendChild(toast);
  setTimeout(() => toast.remove(), 4500);
}

function formatNum(num) {
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M';
  if (num >= 1_000)     return (num / 1_000).toFixed(1) + 'k';
  return num;
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function labelColor(color) {
  const hex = '#' + color;
  const r = parseInt(color.slice(0, 2), 16);
  const g = parseInt(color.slice(2, 4), 16);
  const b = parseInt(color.slice(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return { bg: hex, fg: brightness > 128 ? '#000' : '#fff' };
}

/* SKELETON LOADING */

function showSkeletons() {
  ['open', 'in-review', 'closed'].forEach(col => {
    const body = $(`body-${col}`);
    body.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const sk = document.createElement('div');
      sk.className = 'skeleton';
      sk.style.animationDelay = `${i * 0.1}s`;
      body.appendChild(sk);
    }
  });
}

/*  BUILD CARD */

function buildCard(issue) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.id = issue.id;
  card.draggable = true;

  /* TOP */
  const top = document.createElement('div');
  top.className = 'card-top';

  const num = document.createElement('span');
  num.className = 'card-num';
  num.textContent = `#${issue.number}`;

  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = issue.title;

  top.appendChild(num);
  top.appendChild(title);

  /* LABELS */
  const labelsRow = document.createElement('div');
  labelsRow.className = 'card-labels';

  (issue.labels || []).slice(0, 4).forEach(label => {
    const chip = document.createElement('span');
    chip.className = 'label-chip';
    const colors = labelColor(label.color);
    chip.style.background = colors.bg;
    chip.style.color = colors.fg;
    chip.textContent = label.name;
    labelsRow.appendChild(chip);
  });

  /* FOOTER */
  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const assigneeWrap = document.createElement('div');
  assigneeWrap.className = 'card-assignee';

  const avatar = document.createElement('div');
  avatar.className = 'avatar';

  if (issue.assignee) {
    const img = document.createElement('img');
    img.src = issue.assignee.avatar_url + '&s=40';
    img.alt = issue.assignee.login;
    img.loading = 'lazy';
    avatar.appendChild(img);

    const name = document.createElement('span');
    name.textContent = issue.assignee.login;

    assigneeWrap.appendChild(avatar);
    assigneeWrap.appendChild(name);
  } else {
    avatar.innerHTML = '<i class="fa-solid fa-user"></i>';
    const name = document.createElement('span');
    name.textContent = 'Unassigned';
    name.style.color = 'var(--text3)';
    assigneeWrap.appendChild(avatar);
    assigneeWrap.appendChild(name);
  }

  /* STATS */
  const stats = document.createElement('div');
  stats.className = 'card-stats';

  const comments = document.createElement('span');
  comments.className = 'card-stat';
  comments.innerHTML = `<i class="fa-regular fa-comment"></i> ${issue.comments}`;

  const created = document.createElement('span');
  created.className = 'card-stat';
  created.innerHTML = `<i class="fa-regular fa-clock"></i> ${timeAgo(issue.created_at)}`;

  stats.appendChild(comments);
  stats.appendChild(created);

  footer.appendChild(assigneeWrap);
  footer.appendChild(stats);

  card.appendChild(top);
  if ((issue.labels || []).length) card.appendChild(labelsRow);
  card.appendChild(footer);

  return card;
}

/* FILTERS*/

function getFilteredIssues(colStatus) {
  const labelFilter   = $('filterLabel').value.trim().toLowerCase();
  const assigneeFilter = $('filterAssignee').value.trim().toLowerCase();
  const keywordFilter  = $('filterKeyword').value.trim().toLowerCase();

  return state.board[colStatus].filter(issue => {
    const labels   = (issue.labels || []).map(l => l.name.toLowerCase());
    const assignee = issue.assignee?.login?.toLowerCase() || '';
    const title    = issue.title?.toLowerCase() || '';
    const body     = issue.body?.toLowerCase() || '';

    if (labelFilter   && !labels.some(l => l.includes(labelFilter))) return false;
    if (assigneeFilter && !assignee.includes(assigneeFilter))         return false;
    if (keywordFilter  && !title.includes(keywordFilter) && !body.includes(keywordFilter)) return false;

    return true;
  });
}

/*RENDER COLUMN */

function renderColumn(colStatus) {
  const body   = $(`body-${colStatus}`);
  body.innerHTML = '';

  const issues = getFilteredIssues(colStatus);
  $(`count-${colStatus}`).textContent = issues.length;

  if (issues.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `<i class="fa-solid fa-inbox"></i><p>No issues found</p>`;
    body.appendChild(empty);
    return;
  }

  issues.forEach((issue, index) => {
    const card = buildCard(issue);
    card.style.animationDelay = `${index * 0.04}s`;
    body.appendChild(card);
  });
}

/* RENDER BOARD */

function renderBoard() {
  ['open', 'in-review', 'closed'].forEach(renderColumn);

  /* Load More — open */
  const moreOpen = $('more-open');
  if (state.hasMore.open) {
    moreOpen.classList.add('visible');
  } else {
    moreOpen.classList.remove('visible');
  }

  /* Load More — closed */
  const moreClosed = $('more-closed');
  if (state.hasMore.closed) {
    moreClosed.classList.add('visible');
  } else {
    moreClosed.classList.remove('visible');
  }
}

/* FETCH DATA */

async function fetchData(repo, pageOpen, pageClosed, isLoadMore = false) {
  if (state.loading) return;
  state.loading = true;

  const base    = `https://api.github.com/repos/${repo}`;
  const headers = { Accept: 'application/vnd.github+json' };

  $('hero').style.display    = 'none';
  $('board').style.display   = 'grid';
  $('filterBar').style.display = 'flex';

  if (!isLoadMore) {
    showSkeletons();
  }

  try {
    let repoData = null;

    if (!isLoadMore) {
     
      const [repoRes, openRes, closedRes] = await Promise.all([
        fetch(base, { headers }),
        fetch(`${base}/issues?state=open&per_page=${state.perPage}&page=${pageOpen}`,   { headers }),
        fetch(`${base}/issues?state=closed&per_page=${state.perPage}&page=${pageClosed}`, { headers })
      ]);

      /* error check */
      if (!repoRes.ok) {
        if (repoRes.status === 404) throw { code: 404 };
        if (repoRes.status === 403) throw { code: 403 };
        throw { code: repoRes.status };
      }
      if (!openRes.ok || !closedRes.ok) {
        const bad = openRes.ok ? closedRes : openRes;
        if (bad.status === 403) throw { code: 403 };
        throw { code: bad.status };
      }

      repoData = await repoRes.json();

      const openIssues   = (await openRes.json()).filter(i => !i.pull_request);
      const closedIssues = (await closedRes.json()).filter(i => !i.pull_request);

      /* Repo meta */
      $('metaStars').textContent = formatNum(repoData.stargazers_count);
      $('metaForks').textContent = formatNum(repoData.forks_count);
      $('metaOpen').textContent  = formatNum(repoData.open_issues_count);
      $('repoMeta').style.display = 'flex';

      state.board.open   = openIssues;
      state.board.closed = closedIssues;

      state.hasMore.open   = openIssues.length   === state.perPage;
      state.hasMore.closed = closedIssues.length === state.perPage;

    } else {
      /* Load-more  */
      const fetches = [];

      if (pageOpen > state.page.open) {
        fetches.push(
          fetch(`${base}/issues?state=open&per_page=${state.perPage}&page=${pageOpen}`, { headers })
            .then(r => r.json())
            .then(data => {
              const issues = data.filter(i => !i.pull_request);
              const map = new Map([...state.board.open, ...issues].map(i => [i.id, i]));
              state.board.open = [...map.values()];
              state.page.open = pageOpen;
              state.hasMore.open = issues.length === state.perPage;
            })
        );
      }

      if (pageClosed > state.page.closed) {
        fetches.push(
          fetch(`${base}/issues?state=closed&per_page=${state.perPage}&page=${pageClosed}`, { headers })
            .then(r => r.json())
            .then(data => {
              const issues = data.filter(i => !i.pull_request);
              const map = new Map([...state.board.closed, ...issues].map(i => [i.id, i]));
              state.board.closed = [...map.values()];
              state.page.closed = pageClosed;
              state.hasMore.closed = issues.length === state.perPage;
            })
        );
      }

      await Promise.all(fetches);
    }

    renderBoard();

    if (!isLoadMore) {
      const openCount   = state.board.open.length;
      const closedCount = state.board.closed.length;
      showToast('success', 'Repository Loaded',
        `${openCount} open · ${closedCount} closed issues fetched`);
    }

  } catch (err) {
    if (!isLoadMore) {
      ['open', 'in-review', 'closed'].forEach(col => {
        $(`body-${col}`).innerHTML = '';
      });
    }

    if (err.code === 404) {
      showToast('error', '404 – Not Found', 'Repository does not exist. Check the owner/repo spelling.');
    } else if (err.code === 403) {
      showToast('warn', 'Rate Limited', 'GitHub API rate limit exceeded. Wait a minute and try again.');
    } else if (err instanceof TypeError) {
      showToast('error', 'Network Error', 'Could not reach GitHub. Check your internet connection.');
    } else {
      showToast('error', 'Unexpected Error', 'Something went wrong. Please try again.');
    }

  } finally {
    state.loading = false;
  }
}

/*  DRAG & DROP   */

function initDragDrop() {
  document.querySelectorAll('.col-body').forEach(body => {

    /* DRAG START */
    body.addEventListener('dragstart', e => {
      const card = e.target.closest('.card');
      if (!card) return;
      state.dragId = parseInt(card.dataset.id);
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    /* DRAG END  */
    body.addEventListener('dragend', e => {
      const card = e.target.closest('.card');
      if (card) card.classList.remove('dragging');
      document.querySelectorAll('.column').forEach(col => col.classList.remove('drag-over'));
    });

    /* DRAG OVER*/
    body.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      body.closest('.column').classList.add('drag-over');
    });

    /* DRAG LEAVE */
    body.addEventListener('dragleave', e => {
      if (!body.contains(e.relatedTarget)) {
        body.closest('.column').classList.remove('drag-over');
      }
    });

    /* DROP */
    body.addEventListener('drop', e => {
      e.preventDefault();
      const column = body.closest('.column');
      column.classList.remove('drag-over');

      const targetStatus = column.dataset.status;
      const dragId = state.dragId;
      if (!dragId) return;

      let draggedIssue = null;
      let sourceColumn = null;

      ['open', 'in-review', 'closed'].forEach(col => {
        const index = state.board[col].findIndex(issue => issue.id === dragId);
        if (index !== -1) {
          draggedIssue = state.board[col][index];
          sourceColumn = col;
          state.board[col].splice(index, 1);
        }
      });

      if (draggedIssue) {
        state.board[targetStatus].unshift(draggedIssue);
        if (targetStatus !== sourceColumn) {
          showToast('info', 'Card Moved',
            `#${draggedIssue.number} moved to ${targetStatus.replace('-', ' ')}`);
        }
        renderBoard();
      }

      state.dragId = null;
    });
  });

  
  document.querySelectorAll('.column').forEach(col => {
    col.addEventListener('dragover', e => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', e => {
      if (!col.contains(e.relatedTarget)) {
        col.classList.remove('drag-over');
      }
    });
    col.addEventListener('drop', e => {
      e.preventDefault();
      col.classList.remove('drag-over');

      const targetStatus = col.dataset.status;
      const dragId = state.dragId;
      if (!dragId) return;

      let draggedIssue = null;
      let sourceColumn = null;

      ['open', 'in-review', 'closed'].forEach(c => {
        const index = state.board[c].findIndex(i => i.id === dragId);
        if (index !== -1) {
          draggedIssue = state.board[c][index];
          sourceColumn = c;
          state.board[c].splice(index, 1);
        }
      });

      if (draggedIssue) {
        state.board[targetStatus].unshift(draggedIssue);
        if (targetStatus !== sourceColumn) {
          showToast('info', 'Card Moved',
            `#${draggedIssue.number} moved to ${targetStatus.replace('-', ' ')}`);
        }
        renderBoard();
      }

      state.dragId = null;
    });
  });
}

/* CARD CLICK  */

function initCardClicks() {
  document.querySelectorAll('.col-body').forEach(body => {
    body.addEventListener('click', e => {
      if (state.dragId) return; // ignore clicks during drag

      const card = e.target.closest('.card');
      if (!card) return;

      const id = parseInt(card.dataset.id);
      let issue = null;

      ['open', 'in-review', 'closed'].forEach(col => {
        const found = state.board[col].find(i => i.id === id);
        if (found) issue = found;
      });

      if (issue) openPanel(issue);
    });
  });
}

/* DETAIL PANEL*/

function openPanel(issue) {
  $('panelNum').textContent   = `#${issue.number}`;
  $('panelTitle').textContent = issue.title;

  const body = $('panelBody');
  body.innerHTML = '';

  /* Labels HTML */
  let labelsHTML = (issue.labels || [])
    .map(label => {
      const colors = labelColor(label.color);
      return `<span class="label-chip" style="background:${colors.bg};color:${colors.fg}">${label.name}</span>`;
    })
    .join('');

  /* Assignee */
  const assigneeHTML = issue.assignee
    ? `<div style="display:flex;align-items:center;gap:8px">
         <img src="${issue.assignee.avatar_url}&s=40" style="width:22px;height:22px;border-radius:50%;border:1px solid var(--border)" alt="" loading="lazy">
         <span>${issue.assignee.login}</span>
       </div>`
    : `<span style="color:var(--text3)">Unassigned</span>`;

  /* Safe body text */
  const bodyText = issue.body
    ? issue.body.slice(0, 2000)
    : 'No description provided.';

  body.innerHTML = `
    <div class="panel-section">
      <div class="panel-section-title">
        <i class="fa-solid fa-tag"></i> Labels
      </div>
      <div class="panel-labels">
        ${labelsHTML || '<span style="color:var(--text3);font-size:.8rem">No labels</span>'}
      </div>
    </div>

    <div class="panel-section">
      <div class="panel-section-title">
        <i class="fa-solid fa-circle-info"></i> Details
      </div>
      <div class="panel-meta-grid">
        <div class="panel-meta-item">
          <div class="panel-meta-label">State</div>
          <div class="panel-meta-value">${issue.state}</div>
        </div>
        <div class="panel-meta-item">
          <div class="panel-meta-label">Comments</div>
          <div class="panel-meta-value">
            <i class="fa-regular fa-comment" style="color:var(--accent)"></i>
            ${issue.comments}
          </div>
        </div>
        <div class="panel-meta-item">
          <div class="panel-meta-label">Created</div>
          <div class="panel-meta-value">${new Date(issue.created_at).toLocaleDateString()}</div>
        </div>
        <div class="panel-meta-item">
          <div class="panel-meta-label">Assignee</div>
          <div class="panel-meta-value">${assigneeHTML}</div>
        </div>
      </div>
    </div>

    <div class="panel-section">
      <div class="panel-section-title">
        <i class="fa-regular fa-file-lines"></i> Description
      </div>
      <div class="panel-body-text">${bodyText}</div>
    </div>

    <div class="panel-section">
      <a class="panel-link" href="${issue.html_url}" target="_blank" rel="noopener">
        <i class="fa-brands fa-github"></i> View on GitHub
      </a>
    </div>
  `;

  $('detailPanel').classList.add('open');
  $('panelBackdrop').classList.add('open');
}

function closePanel() {
  $('detailPanel').classList.remove('open');
  $('panelBackdrop').classList.remove('open');
}

/* FILTERS */

function initFilters() {
  ['filterLabel', 'filterAssignee', 'filterKeyword'].forEach(id => {
    $(id).addEventListener('input', () => renderBoard());
  });

  $('clearFilters').addEventListener('click', () => {
    $('filterLabel').value    = '';
    $('filterAssignee').value = '';
    $('filterKeyword').value  = '';
    renderBoard();
  });
}

/* FETCH TRIGGER */

function triggerFetch() {
  const value = $('repoInput').value.trim();

  if (!value || !value.includes('/')) {
    showToast('warn', 'Invalid Input', 'Enter a repository as owner/repo, e.g. facebook/react');
    return;
  }

  state.repo     = value;
  state.page.open   = 1;
  state.page.closed = 1;

  state.board = { open: [], 'in-review': [], closed: [] };
  state.hasMore = { open: false, closed: false };

  fetchData(value, 1, 1, false);
}

/* EVENTS */

/* Fetch button */
$('fetchBtn').addEventListener('click', triggerFetch);

/* Enter key */
$('repoInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') triggerFetch();
});

/* Quick-search chips */
document.querySelectorAll('.hint-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    $('repoInput').value = chip.dataset.repo;
    triggerFetch();
  });
});

/* Load More — open (delegated on static wrapper) */
$('more-open').addEventListener('click', e => {
  if (!e.target.closest('.load-more-btn')) return;
  if (state.loading || !state.repo) return;
  const nextPage = state.page.open + 1;
  fetchData(state.repo, nextPage, state.page.closed, true);
});

/* Load More — closed (delegated on static wrapper) */
$('more-closed').addEventListener('click', e => {
  if (!e.target.closest('.load-more-btn')) return;
  if (state.loading || !state.repo) return;
  const nextPage = state.page.closed + 1;
  fetchData(state.repo, state.page.open, nextPage, true);
});

/* Panel close */
$('panelClose').addEventListener('click', closePanel);
$('panelBackdrop').addEventListener('click', closePanel);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closePanel();
});

/* INIT */
initDragDrop();
initCardClicks();
initFilters();
