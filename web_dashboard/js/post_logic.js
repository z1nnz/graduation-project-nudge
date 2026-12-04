/* POST INTERACTIVITY LOGIC */

window.togglePostMenu = function(id) {
  const menu = document.getElementById('post-menu-' + id);
  if (menu) {
    menu.classList.toggle('show');
  }
};

// Close dropdown when clicking outside
document.addEventListener('click', function(e) {
  if (!e.target.closest('.fb-post-dropdown-container')) {
    document.querySelectorAll('.fb-post-dropdown-menu.show').forEach(m => m.classList.remove('show'));
  }
});

function getProfileUserId() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('userId') || urlParams.get('id') || (localStorage.getItem('nudgeActiveDemoUserId') || 'an_nudge');
}

function getActiveUserName() {
  // Signed in: the person's own nickname, as shown on their card.
  if (typeof firebase !== 'undefined' && firebase.auth?.().currentUser) {
    return document.getElementById('profileMainName')?.textContent.trim() || '我';
  }
  return localStorage.getItem('nudgeActiveDemoUserName') || '訪客';
}

function requireOwnProfileId() {
  const profileId = getProfileUserId();
  const activeUserId =
    typeof firebase !== 'undefined' && firebase.auth
      ? firebase.auth().currentUser?.uid
      : null;
  if (!activeUserId || profileId !== activeUserId) {
    toast('私人動態目前只能由本人操作；好友互動不會寫入對方的私人帳號。');
    return null;
  }
  return profileId;
}

async function mutateProfilePost(profileId, id, isWelcome, isCustom, change) {
  const ref = db.collection('users').doc(profileId);
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || firebase.auth().currentUser?.uid !== profileId) {
      throw new Error('Profile unavailable');
    }
    const data = snapshot.data();
    if (isWelcome) {
      const post = data.welcomePost || {};
      const patch = change(post);
      transaction.set(ref, { welcomePost: patch }, { merge: true });
      return patch;
    }
    if (isCustom) {
      const posts = [...(data.customPosts || [])];
      const index = posts.findIndex(post => post.id === id);
      if (index < 0 || posts[index].isDeleted) throw new Error('Post unavailable');
      const patch = change(posts[index]);
      posts[index] = { ...posts[index], ...patch };
      transaction.update(ref, { customPosts: posts });
      return patch;
    }
    const summary = (data.dailySummaries || []).find(item => item.date === id);
    if (!summary) throw new Error('Post unavailable');
    const metadata = data.dailyPostMetadata?.[id] || {};
    const post = {
      ...(summary.customText != null ? { customText: summary.customText } : {}),
      ...(summary.isDeleted != null ? { isDeleted: summary.isDeleted } : {}),
      ...(summary.likes != null ? { likes: summary.likes } : {}),
      ...(summary.likedBy != null ? { likedBy: summary.likedBy } : {}),
      ...(summary.comments != null ? { comments: summary.comments } : {}),
      ...metadata,
    };
    if (post.isDeleted) throw new Error('Post unavailable');
    const patch = change(post);
    transaction.set(ref, { dailyPostMetadata: { [id]: { ...post, ...patch } } }, { merge: true });
    return patch;
  });
}

window.editPost = function(id, isWelcome, isCustom) {
  window.togglePostMenu(id);
  const profileId = requireOwnProfileId();
  if (!profileId) return;
  
  // Custom Modal for editing
  let modal = document.getElementById('editPostModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'editPostModal';
    modal.className = 'post-modal-overlay';
    modal.innerHTML = `<div class="post-modal-box"><div class="post-modal-title">修改貼文</div><textarea id="editPostTextarea" class="post-modal-textarea" placeholder="想說些什麼..."></textarea><div class="post-modal-actions"><button class="post-modal-btn cancel" onclick="closeEditModal()">取消</button><button class="post-modal-btn submit" id="editPostSubmitBtn">儲存</button></div></div>`;
    document.body.appendChild(modal);
    
    window.closeEditModal = function() {
      document.getElementById('editPostModal').classList.remove('show');
    };
  }
  
  // Find current text
  const contentEl = document.getElementById('post-content-' + id);
  const currentText = contentEl ? contentEl.innerText : '';
  const textarea = document.getElementById('editPostTextarea');
  textarea.value = currentText;
  
  const submitBtn = document.getElementById('editPostSubmitBtn');
  submitBtn.onclick = async function() {
    const newText = textarea.value.trim();
    if (!newText || submitBtn.disabled) return;
    submitBtn.disabled = true;
    
    submitBtn.textContent = '儲存中...';
    try {
      await mutateProfilePost(profileId, id, isWelcome, isCustom,
        () => isCustom ? { content: newText } : { customText: newText });
      toast('貼文已更新！');
      window.closeEditModal();
      window.location.reload();
    } catch (e) {
      console.error(e);
      toast('更新失敗');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = '儲存';
  };
  
  modal.classList.add('show');
};

window.deletePost = async function(id, isWelcome, isCustom) {
  window.togglePostMenu(id);
  if (!confirm('確定要刪除這篇貼文嗎？刪除後無法恢復。')) return;
  
  const profileId = requireOwnProfileId();
  if (!profileId) return;
  try {
    await mutateProfilePost(profileId, id, isWelcome, isCustom, () => ({ isDeleted: true }));
    toast('貼文已刪除！');
    window.location.reload();
  } catch (e) {
    console.error(e);
    toast('刪除失敗');
  }
};

window.toggleLikePost = async function(id, isWelcome, isCustom) {
  const profileId = requireOwnProfileId();
  if (!profileId) return;
  const activeUserName = getActiveUserName();
  try {
    const patch = await mutateProfilePost(profileId, id, isWelcome, isCustom, post => {
      // Only the owner can act here; older likes were stored as 訪客 or under a former nickname.
      const likedBy = (post.likedBy || []).length ? [] : [activeUserName];
      return { likedBy, likes: likedBy.length };
    });
    toast(patch.likedBy.includes(activeUserName) ? '已按讚動態' : '已取消按讚');
    window.location.reload();
  } catch (e) {
    console.error(e);
  }
};

window.addCommentToPost = function(id, isWelcome, isCustom) {
  const profileId = requireOwnProfileId();
  if (!profileId) return;
  
  let modal = document.getElementById('commentPostModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'commentPostModal';
    modal.className = 'post-modal-overlay';
    modal.innerHTML = `<div class="post-modal-box"><div class="post-modal-title">新增留言</div><textarea id="commentPostTextarea" class="post-modal-textarea" placeholder="寫下你的留言..."></textarea><div class="post-modal-actions"><button class="post-modal-btn cancel" onclick="closeCommentModal()">取消</button><button class="post-modal-btn submit" id="commentPostSubmitBtn">發佈</button></div></div>`;
    document.body.appendChild(modal);
    
    window.closeCommentModal = function() {
      document.getElementById('commentPostModal').classList.remove('show');
    };
  }
  
  const textarea = document.getElementById('commentPostTextarea');
  textarea.value = '';
  
  const submitBtn = document.getElementById('commentPostSubmitBtn');
  submitBtn.onclick = async function() {
    const text = textarea.value.trim();
    if (!text || text.length > 500 || submitBtn.disabled) return;
    submitBtn.disabled = true;
    submitBtn.textContent = '發佈中…';
    const author = getActiveUserName();
    const commentObj = {
      author: author,
      text: text,
      timestamp: new Date().toISOString()
    };
    
    try {
      await mutateProfilePost(profileId, id, isWelcome, isCustom, post =>
        ({ comments: [...(post.comments || []), commentObj] }));
      toast('留言已發佈！');
      window.closeCommentModal();
      window.location.reload();
    } catch (e) {
      console.error(e);
      toast('留言失敗');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = '發佈';
  };
  
  modal.classList.add('show');
};

window.sharePost = function(id) {
  if (!requireOwnProfileId()) return;
  const text = document.getElementById('post-content-' + id)?.innerText.trim();
  if (!text) { toast('這篇動態沒有可分享的文字'); return; }
  const url = new URL('shared-post.html', window.location.href);
  url.hash = new URLSearchParams({ text });
  navigator.clipboard.writeText(url.href).then(() => {
    toast('已複製這篇動態的文字連結');
  }).catch(() => {
    toast('複製失敗');
  });
};

window.deleteComment = async function(postId, isWelcome, isCustom, commentIndex) {
  if (!confirm('確定要刪除這則留言嗎？')) return;
  
  const profileId = requireOwnProfileId();
  if (!profileId) return;
  try {
    await mutateProfilePost(profileId, postId, isWelcome, isCustom, post => ({
      comments: (post.comments || []).filter((_, index) => index !== commentIndex),
    }));
    toast('留言已刪除！');
    window.location.reload();
  } catch (e) {
    console.error(e);
    toast('刪除失敗');
  }
};

window.openCreatePostModal = function() {
  const profileId = requireOwnProfileId();
  if (!profileId) return;
  
  let modal = document.getElementById('createPostModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'createPostModal';
    modal.className = 'post-modal-overlay';
    modal.innerHTML = `<div class="post-modal-box"><div class="post-modal-title">發佈新貼文</div><textarea id="createPostTextarea" class="post-modal-textarea" aria-label="貼文內容" placeholder="想記下什麼？（只有你看得到）" maxlength="500"></textarea><div class="post-modal-actions"><button class="post-modal-btn cancel" onclick="closeCreatePostModal()">取消</button><button class="post-modal-btn submit" id="createPostSubmitBtn">發佈</button></div></div>`;
    document.body.appendChild(modal);
    
    window.closeCreatePostModal = function() {
      document.getElementById('createPostModal').classList.remove('show');
    };
  }
  
  const textarea = document.getElementById('createPostTextarea');
  textarea.value = '';
  
  const submitBtn = document.getElementById('createPostSubmitBtn');
  submitBtn.onclick = async function() {
    const text = textarea.value.trim();
    if (!text || text.length > 500 || submitBtn.disabled) return;
    submitBtn.disabled = true;
    submitBtn.textContent = '發佈中…';
    try {
      const dbRef = db.collection('users').doc(profileId);
      const newPost = {
        id: 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        content: text,
        timestamp: Date.now(),
        likes: 0,
        likedBy: [],
        comments: [],
        isDeleted: false
      };
      
      await dbRef.update({ customPosts: firebase.firestore.FieldValue.arrayUnion(newPost) });
      
      toast('貼文已發佈！');
      window.closeCreatePostModal();
      window.location.reload();
    } catch (e) {
      console.error(e);
      toast('發佈失敗');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = '發佈';
  };
  
  modal.classList.add('show');
};
