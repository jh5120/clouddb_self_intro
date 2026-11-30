// 방명록: AWS AppSync(GraphQL) → DynamoDB(Guestbook 테이블)
// 엔드포인트와 API 키는 서버의 .env 값을 /config.js 로 받아 옴 (깃에 키를 올리지 않기 위함)
const { endpoint: ENDPOINT, apiKey: API_KEY } = window.APPSYNC_CONFIG || {};

const form = document.getElementById('gb-form');
const list = document.getElementById('gb-list');
const errorEl = document.getElementById('gb-error');

// AppSync에 GraphQL 요청 보내기 (API 키 인증)
async function gql(query, variables = {}) {
  if (!ENDPOINT || !API_KEY) {
    throw new Error('AppSync 설정이 없어요. .env 의 APPSYNC_ENDPOINT / APPSYNC_API_KEY 를 확인해 주세요.');
  }
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0].message);
  return json.data;
}

// createdAt 은 "ISO시간#랜덤ID" 형식이라 # 앞부분만 날짜로 사용
function formatDate(value) {
  const d = new Date(String(value).split('#')[0]);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
}

// textContent 로만 넣어서 XSS 방지
function renderItem(item) {
  const li = document.createElement('li');
  const meta = document.createElement('div');
  meta.className = 'gb-meta';
  const name = document.createElement('strong');
  name.textContent = item.name;
  const date = document.createElement('span');
  date.textContent = formatDate(item.createdAt);
  meta.append(name, date);
  const msg = document.createElement('p');
  msg.className = 'gb-msg';
  msg.textContent = item.message;
  li.append(meta, msg);
  return li;
}

function showEmpty() {
  list.innerHTML = '<li class="gb-empty">아직 방명록이 없어요. 첫 글을 남겨주세요!</li>';
}

async function loadGuestbook() {
  try {
    const data = await gql(`
      query List {
        listGuestbook(limit: 50) { name message createdAt }
      }
    `);
    const items = data.listGuestbook || [];
    list.innerHTML = '';
    if (items.length === 0) return showEmpty();
    items.forEach((item) => list.append(renderItem(item)));
  } catch (err) {
    console.error(err);
    list.innerHTML = '<li class="gb-empty">방명록을 불러오지 못했어요.</li>';
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.hidden = true;
  const button = form.querySelector('button');

  const name = document.getElementById('gb-name').value.trim();
  const message = document.getElementById('gb-message').value.trim();
  if (!name || name.length > 30) {
    errorEl.textContent = '이름은 1~30자로 입력해 주세요.';
    errorEl.hidden = false;
    return;
  }
  if (!message || message.length > 500) {
    errorEl.textContent = '메시지는 1~500자로 입력해 주세요.';
    errorEl.hidden = false;
    return;
  }

  button.disabled = true;
  try {
    const data = await gql(
      `mutation Add($name: String!, $message: String!) {
         addGuestbook(name: $name, message: $message) { name message createdAt }
       }`,
      { name, message }
    );

    if (list.querySelector('.gb-empty')) list.innerHTML = '';
    list.prepend(renderItem(data.addGuestbook));
    document.getElementById('gb-message').value = '';
  } catch (err) {
    console.error(err);
    errorEl.textContent = '저장하지 못했어요: ' + err.message;
    errorEl.hidden = false;
  } finally {
    button.disabled = false;
  }
});

loadGuestbook();
