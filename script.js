// ============================================
// My Blog — script.js
// API: https://jsonplaceholder.typicode.com
// Note: it fakes POST/PUT/DELETE (nothing is really saved),
// so we also update the local posts array to reflect changes.
// ============================================

const API = 'https://jsonplaceholder.typicode.com';

let posts = [];
let currentPostId = null;
let editing = false;

// ----- highlight the current sidebar icon -----
function setActive(id) {
    document.querySelectorAll('.nav-icon').forEach(el => el.classList.remove('active'));
    if (id) document.getElementById(id).classList.add('active');
}

// ----- the "logged in" account: GET /users/1 -----
let account = null;

async function loadAccount() {
    const res = await fetch(API + '/users/1');
    account = await res.json();
    const firstName = account.name.split(' ')[0];   // "Leanne Graham" -> "Leanne"
    document.getElementById('helloUser').textContent = 'Hello, ' + firstName;
}

// ----- switch between the pages -----
function showPage(id, title) {
    document.getElementById('dashboardPage').classList.add('hidden');
    document.getElementById('listPage').classList.add('hidden');
    document.getElementById('detailPage').classList.add('hidden');
    document.getElementById('formPage').classList.add('hidden');
    document.getElementById(id).classList.remove('hidden');
    document.getElementById('pageTitle').textContent = title;
}

// DASHBOARD = overview: stats + 3 most recent posts
function showDashboard() {
    setActive('navDashboard');
    showPage('dashboardPage', 'DASHBOARD');
    document.getElementById('statPosts').textContent = posts.length;
    document.getElementById('statComments').textContent = commentCount;
    document.getElementById('statMine').textContent = posts.filter(p => p._local).length;
    document.getElementById('recentList').innerHTML = posts.slice(0, 3).map(post => `
        <div class="post-row">
            <h3>${post.title}</h3>
            <p>${post.body.slice(0, 120)}...</p>
            <button onclick="viewPost(${post.id})">View</button>
        </div>
    `).join('');
}

// POSTS = the full paginated list
function showPosts() {
    setActive('navPosts');
    showPage('listPage', 'POSTS');
    renderPosts(posts);
}

function goBack() {
    currentPostId = null;
    editing = false;
    showPosts();
}

// ----- Blog list: GET /posts (all posts) -----
let commentCount = '–';

async function loadPosts() {
    const res = await fetch(API + '/posts');
    posts = await res.json();
    showDashboard();   // land on the dashboard first

    // fetch total comment count for the stat card
    const cRes = await fetch(API + '/comments');
    commentCount = (await cRes.json()).length;
    document.getElementById('statComments').textContent = commentCount;
}

// ----- pagination: 10 posts per page -----
const PER_PAGE = 10;
let pageNum = 1;        // which page we're on
let currentList = [];   // the list being paged (all posts, or search results)

function renderPosts(list) {
    currentList = list;

    // nothing matched the search
    if (list.length === 0) {
        document.getElementById('postList').innerHTML =
            '<p style="color:#999; padding:20px;">No posts found. ' +
            'Tip: the post text is Latin — try "qui", "est" or "aut".</p>';
        return;
    }

    const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    if (pageNum > totalPages) pageNum = totalPages;   // e.g. after a delete
    if (pageNum < 1) pageNum = 1;

    // cut out just this page's slice: page 1 = items 0-9, page 2 = 10-19...
    const start = (pageNum - 1) * PER_PAGE;
    const pagePosts = list.slice(start, start + PER_PAGE);

    const container = document.getElementById('postList');
    container.innerHTML = pagePosts.map(post => `
        <div class="post-row">
            <h3>${post.title}</h3>
            <p>${post.body.slice(0, 120)}...</p>
            <button onclick="viewPost(${post.id})">View</button>
        </div>
    `).join('') + `
        <div class="pager">
            <button onclick="prevPage()" ${pageNum === 1 ? 'disabled' : ''}>&larr; Prev</button>
            <span>Page ${pageNum} of ${totalPages}</span>
            <button onclick="nextPage()" ${pageNum === totalPages ? 'disabled' : ''}>Next &rarr;</button>
        </div>
    `;
}

function nextPage() {
    pageNum++;
    renderPosts(currentList);
}

function prevPage() {
    pageNum--;
    renderPosts(currentList);
}

// ----- Blog details: GET /posts/{id} + GET /comments?postId={id} -----
async function viewPost(id) {
    currentPostId = id;
    let post = posts.find(p => p.id === id);
    showPage('detailPage', 'POST');

    // fetch the single post from the API — unless we created or
    // edited it locally (the server doesn't know about those changes)
    if (!post._local) {
        const res = await fetch(API + '/posts/' + id);
        if (res.ok) post = await res.json();
    }
    document.getElementById('postTitle').textContent = post.title;
    document.getElementById('postBody').textContent = post.body;

    const res = await fetch(API + '/comments?postId=' + id);
    const comments = await res.json();
    // my own comments first (kept locally, since the server won't save them)
    const mine = myComments[id] || [];
    document.getElementById('commentList').innerHTML =
        mine.map(c => commentHtml(c, true)).join('') +
        comments.map(c => commentHtml(c, false)).join('');
}

function commentHtml(c, isMine) {
    return `
        <div class="comment${isMine ? ' mine' : ''}">
            <strong>${c.name}</strong> <small>${c.email}</small>
            <p>${c.body}</p>
        </div>
    `;
}

// ----- write a comment: POST /comments -----
// The API fakes the save, so we also keep my comments in
// myComments (per post id) — that way they survive leaving
// the page and coming back.
let myComments = {};

async function addComment() {
    const text = document.getElementById('commentInput').value.trim();
    if (!text) { alert('Write something first.'); return; }

    const res = await fetch(API + '/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            postId: currentPostId,
            name: account ? account.name : 'Me',
            email: account ? account.email : 'me@example.com',
            body: text
        })
    });
    const created = await res.json();   // server replies with id 501 (fake)

    // remember it locally and show it at the top of the list
    if (!myComments[currentPostId]) myComments[currentPostId] = [];
    myComments[currentPostId].unshift(created);
    document.getElementById('commentList')
        .insertAdjacentHTML('afterbegin', commentHtml(created, true));
    document.getElementById('commentInput').value = '';
}

// ----- search -----
function searchPosts() {
    const term = document.getElementById('searchBox').value.toLowerCase();
    const results = posts.filter(p =>
        p.title.toLowerCase().includes(term) ||
        p.body.toLowerCase().includes(term)
    );
    pageNum = 1;   // always start search results from page 1
    setActive('navPosts');
    showPage('listPage', term ? 'SEARCH RESULTS' : 'POSTS');
    renderPosts(results);
}

// ----- new / edit form -----
function showAddForm() {
    setActive('navNew');
    editing = false;
    document.getElementById('formHeading').textContent = 'New Post';
    document.getElementById('titleInput').value = '';
    document.getElementById('bodyInput').value = '';
    showPage('formPage', 'NEW POST');
}

function showEditForm() {
    const post = posts.find(p => p.id === currentPostId);
    editing = true;
    document.getElementById('formHeading').textContent = 'Edit Post';
    document.getElementById('titleInput').value = post.title;
    document.getElementById('bodyInput').value = post.body;
    showPage('formPage', 'EDIT POST');
}

async function savePost() {
    const title = document.getElementById('titleInput').value;
    const body = document.getElementById('bodyInput').value;
    if (!title || !body) { alert('Please fill in both fields.'); return; }

    if (editing) {
        // update -> PUT
        await fetch(API + '/posts/' + currentPostId, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: currentPostId, title, body, userId: 1 })
        });
        const i = posts.findIndex(p => p.id === currentPostId);
        posts[i].title = title;
        posts[i].body = body;
        posts[i]._local = true;   // remember: our copy is newer than the server's
    } else {
        // create -> POST
        const res = await fetch(API + '/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, body, userId: 1 })
        });
        const created = await res.json();
        created.id = Math.max(...posts.map(p => p.id), 100) + 1;
        created._local = true;   // this post only exists in our browser
        posts.unshift(created);
    }
    goBack();
}

// ----- delete -----
async function deletePost() {
    if (!confirm('Delete this post?')) return;
    await fetch(API + '/posts/' + currentPostId, { method: 'DELETE' });
    posts = posts.filter(p => p.id !== currentPostId);
    goBack();
}

// ----- start the app -----
loadPosts();
loadAccount();
