import React, { useState, useEffect } from 'react';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080';
const READ_ONLY = process.env.REACT_APP_READ_ONLY === 'true';

// Deloitte colors
const DELOITTE_GREEN = '#86BC25';
const DELOITTE_BLACK = '#000000';

function App() {
  const [prompts, setPrompts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPrompt, setSelectedPrompt] = useState(null);
  const [editingPrompt, setEditingPrompt] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [newComment, setNewComment] = useState('');
  const [commenterName, setCommenterName] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState(null);

  useEffect(() => {
    fetchPrompts();
    fetchCategories();
    const savedName = localStorage.getItem('commenterName');
    if (savedName) setCommenterName(savedName);
  }, []);

  const fetchPrompts = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/api/prompts`);
      if (!response.ok) throw new Error('Failed to fetch prompts');
      const data = await response.json();
      setPrompts(data);
      setError(null);
    } catch (err) {
      setError('Could not load prompts. Is the backend running?');
      console.error('Failed to fetch prompts:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${API_URL}/api/categories`);
      const data = await response.json();
      setCategories(['All', ...data]);
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    }
  };

  const handleLike = async (id, e) => {
    e.stopPropagation();
    try {
      const response = await fetch(`${API_URL}/api/prompts/${id}/like`, { method: 'POST' });
      if (response.ok) {
        await fetchPrompts();
        // Update selected prompt if open
        if (selectedPrompt && selectedPrompt.id === id) {
          const updatedPrompts = await fetch(`${API_URL}/api/prompts`).then(r => r.json());
          const updated = updatedPrompts.find(p => p.id === id);
          if (updated) setSelectedPrompt(updated);
        }
      }
    } catch (err) {
      console.error('Failed to like prompt:', err);
    }
  };

  const handleUnlike = async (id, e) => {
    e.stopPropagation();
    try {
      const response = await fetch(`${API_URL}/api/prompts/${id}/unlike`, { method: 'POST' });
      if (response.ok) {
        await fetchPrompts();
        // Update selected prompt if open
        if (selectedPrompt && selectedPrompt.id === id) {
          const updatedPrompts = await fetch(`${API_URL}/api/prompts`).then(r => r.json());
          const updated = updatedPrompts.find(p => p.id === id);
          if (updated) setSelectedPrompt(updated);
        }
      }
    } catch (err) {
      console.error('Failed to unlike prompt:', err);
    }
  };

  const handleAddComment = async (promptId) => {
    if (!newComment.trim() || !commenterName.trim()) return;
    
    setSubmittingComment(true);
    setCommentError(null);
    
    try {
      const response = await fetch(`${API_URL}/api/prompts/${promptId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          author: commenterName.trim(),
          text: newComment.trim()
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      // Save commenter name for future use
      localStorage.setItem('commenterName', commenterName.trim());
      setNewComment('');
      
      // Refresh prompts and update selected prompt
      await fetchPrompts();
      const updatedPrompts = await fetch(`${API_URL}/api/prompts`).then(r => r.json());
      const updated = updatedPrompts.find(p => p.id === promptId);
      if (updated) setSelectedPrompt(updated);
      
    } catch (err) {
      console.error('Failed to add comment:', err);
      setCommentError(`Failed to post comment: ${err.message}. Please try again.`);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSavePrompt = async (promptData) => {
    if (READ_ONLY) return;
    try {
      const url = editingPrompt 
        ? `${API_URL}/api/prompts/${editingPrompt.id}`
        : `${API_URL}/api/prompts`;
      
      const response = await fetch(url, {
        method: editingPrompt ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(promptData)
      });

      if (response.ok) {
        await fetchPrompts();
        await fetchCategories();
        setShowAddForm(false);
        setEditingPrompt(null);
      }
    } catch (err) {
      console.error('Failed to save prompt:', err);
    }
  };

  const handleDeletePrompt = async (id) => {
    if (READ_ONLY) return;
    if (!window.confirm('Are you sure you want to delete this prompt?')) return;
    
    try {
      const response = await fetch(`${API_URL}/api/prompts/${id}`, { method: 'DELETE' });
      if (response.ok) {
        await fetchPrompts();
        await fetchCategories();
        setSelectedPrompt(null);
      }
    } catch (err) {
      console.error('Failed to delete prompt:', err);
    }
  };

  // Fallback copy function that works on HTTP
  const handleCopy = async (content, id) => {
    try {
      // Try modern clipboard API first (works on HTTPS)
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content);
      } else {
        // Fallback for HTTP - use textarea method
        const textArea = document.createElement('textarea');
        textArea.value = content;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
          document.execCommand('copy');
        } catch (err) {
          console.error('Fallback copy failed:', err);
          alert('Copy failed. Please select and copy the text manually.');
          return;
        } finally {
          textArea.remove();
        }
      }
      
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
      alert('Copy failed. Please select and copy the text manually.');
    }
  };

  const filteredPrompts = prompts.filter(prompt => {
    const matchesCategory = selectedCategory === 'All' || prompt.category === selectedCategory;
    const matchesSearch = prompt.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         prompt.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (prompt.tags && prompt.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase())));
    return matchesCategory && matchesSearch;
  });

  const categoryCount = categories.filter(c => c !== 'All').length;

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const styles = {
    container: { fontFamily: 'Inter, Arial, sans-serif', maxWidth: '1400px', margin: '0 auto', padding: '20px', backgroundColor: '#f5f5f5', minHeight: '100vh' },
    header: { backgroundColor: 'white', color: DELOITTE_BLACK, padding: '20px 30px', borderRadius: '8px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', borderBottom: `3px solid ${DELOITTE_GREEN}` },
    logo: { display: 'flex', alignItems: 'center', gap: '12px' },
    deloitteLogo: { display: 'flex', alignItems: 'baseline', gap: '2px' },
    deloitteD: { fontSize: '36px', fontWeight: '700', color: DELOITTE_BLACK, lineHeight: '1' },
    greenDot: { width: '10px', height: '10px', backgroundColor: DELOITTE_GREEN, borderRadius: '50%', marginBottom: '4px' },
    logoText: { fontSize: '22px', fontWeight: '700', color: DELOITTE_BLACK },
    subtitle: { fontSize: '13px', color: '#666', marginTop: '4px' },
    betaBadge: { backgroundColor: DELOITTE_GREEN, color: 'white', padding: '4px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: '600', marginLeft: '10px', verticalAlign: 'middle' },
    statsContainer: { textAlign: 'right' },
    statsNumber: { fontSize: '24px', fontWeight: '700', color: DELOITTE_BLACK },
    statsLabel: { fontSize: '12px', color: '#666' },
    controls: { display: 'flex', gap: '20px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' },
    searchInput: { padding: '12px 16px', fontSize: '14px', border: '1px solid #ddd', borderRadius: '6px', width: '300px' },
    select: { padding: '12px 16px', fontSize: '14px', border: '1px solid #ddd', borderRadius: '6px', backgroundColor: 'white' },
    addButton: { padding: '12px 24px', backgroundColor: DELOITTE_GREEN, color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '14px' },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '20px' },
    card: { backgroundColor: 'white', borderRadius: '8px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', cursor: 'pointer', transition: 'transform 0.2s, box-shadow 0.2s', border: '1px solid #eee' },
    cardTitle: { fontSize: '18px', fontWeight: '600', marginBottom: '10px', color: DELOITTE_BLACK },
    cardCategory: { display: 'inline-block', padding: '4px 12px', backgroundColor: DELOITTE_GREEN, color: 'white', borderRadius: '4px', fontSize: '12px', fontWeight: '500', marginBottom: '10px' },
    cardTags: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' },
    tag: { padding: '3px 8px', backgroundColor: '#f0f0f0', borderRadius: '4px', fontSize: '11px', color: '#666' },
    cardFooter: { marginTop: '15px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
    likeContainer: { display: 'flex', alignItems: 'center', gap: '8px' },
    likeBtn: { background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', padding: '4px 8px', borderRadius: '4px', transition: 'background 0.2s' },
    likeCount: { color: '#666', fontSize: '13px', fontWeight: '600' },
    commentCount: { color: '#666', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' },
    modal: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
    modalContent: { backgroundColor: 'white', borderRadius: '12px', padding: '30px', maxWidth: '900px', width: '90%', maxHeight: '90vh', overflow: 'auto' },
    promptContent: { backgroundColor: '#f8f8f8', padding: '20px', borderRadius: '8px', whiteSpace: 'pre-wrap', fontFamily: 'Monaco, Consolas, monospace', fontSize: '13px', lineHeight: '1.6', marginTop: '15px', userSelect: 'text' },
    buttonGroup: { display: 'flex', gap: '10px', marginTop: '20px', flexWrap: 'wrap' },
    button: { padding: '10px 20px', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '14px' },
    likeButtonGroup: { display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#f0f0f0', borderRadius: '6px', padding: '4px' },
    likeButtonModal: { display: 'flex', alignItems: 'center', gap: '5px', padding: '8px 12px', backgroundColor: 'transparent', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '14px' },
    readOnlyBanner: { backgroundColor: '#e7f3ff', border: '1px solid #b3d9ff', color: '#0066cc', padding: '12px 16px', borderRadius: '6px', marginBottom: '20px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '10px' },
    commentsSection: { marginTop: '30px', borderTop: '1px solid #eee', paddingTop: '20px' },
    commentsSectionTitle: { fontSize: '16px', fontWeight: '600', marginBottom: '15px', color: DELOITTE_BLACK, display: 'flex', alignItems: 'center', gap: '8px' },
    commentsList: { marginBottom: '20px' },
    commentItem: { backgroundColor: '#f8f8f8', padding: '12px 16px', borderRadius: '8px', marginBottom: '10px' },
    commentHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' },
    commentAuthor: { fontWeight: '600', fontSize: '14px', color: DELOITTE_BLACK },
    commentDate: { fontSize: '12px', color: '#999' },
    commentText: { fontSize: '14px', color: '#444', lineHeight: '1.5' },
    commentForm: { backgroundColor: '#f8f8f8', padding: '16px', borderRadius: '8px' },
    commentFormTitle: { fontSize: '14px', fontWeight: '600', marginBottom: '12px', color: DELOITTE_BLACK },
    commentInputRow: { display: 'flex', gap: '10px', marginBottom: '10px' },
    commentInput: { flex: 1, padding: '10px 12px', fontSize: '14px', border: '1px solid #ddd', borderRadius: '6px' },
    commentTextarea: { width: '100%', padding: '10px 12px', fontSize: '14px', border: '1px solid #ddd', borderRadius: '6px', minHeight: '80px', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' },
    commentSubmitBtn: { padding: '10px 20px', backgroundColor: DELOITTE_GREEN, color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '14px', marginTop: '10px' },
    commentError: { backgroundColor: '#ffe6e6', border: '1px solid #ff9999', color: '#cc0000', padding: '10px', borderRadius: '6px', marginBottom: '10px', fontSize: '13px' },
    noComments: { color: '#999', fontSize: '14px', fontStyle: 'italic' }
  };

  const PromptForm = ({ prompt, onSave, onCancel }) => {
    const [formData, setFormData] = useState({
      title: prompt?.title || '',
      category: prompt?.category || 'Architecture',
      tags: prompt?.tags?.join(', ') || '',
      content: prompt?.content || ''
    });

    const handleSubmit = (e) => {
      e.preventDefault();
      onSave({ ...formData, tags: formData.tags.split(',').map(t => t.trim()).filter(t => t) });
    };

    return (
      <div style={styles.modal}>
        <div style={styles.modalContent}>
          <h2 style={{ marginBottom: '20px' }}>{prompt ? 'Edit Prompt' : 'Add New Prompt'}</h2>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Title</label>
              <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} style={{ ...styles.searchInput, width: '100%' }} required />
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Category</label>
              <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} style={{ ...styles.select, width: '100%' }}>
                <option>Architecture</option>
                <option>Strategy</option>
                <option>Platform</option>
                <option>Infrastructure</option>
                <option>Migration</option>
              </select>
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Tags (comma-separated)</label>
              <input type="text" value={formData.tags} onChange={e => setFormData({...formData, tags: e.target.value})} style={{ ...styles.searchInput, width: '100%' }} placeholder="e.g., gcp, kubernetes, security" />
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Prompt Content</label>
              <textarea value={formData.content} onChange={e => setFormData({...formData, content: e.target.value})} style={{ ...styles.searchInput, width: '100%', minHeight: '300px', fontFamily: 'Monaco, Consolas, monospace' }} required />
            </div>
            <div style={styles.buttonGroup}>
              <button type="submit" style={{ ...styles.button, backgroundColor: DELOITTE_GREEN, color: 'white' }}>Save</button>
              <button type="button" onClick={onCancel} style={{ ...styles.button, backgroundColor: '#f0f0f0' }}>Cancel</button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.logo}>
          <div style={styles.deloitteLogo}>
            <span style={styles.deloitteD}>D</span>
            <span style={styles.greenDot}></span>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span style={styles.logoText}>AI Enablement - Prompt & Agentic Library</span>
              {READ_ONLY && <span style={styles.betaBadge}>BETA</span>}
            </div>
            <div style={styles.subtitle}>Deloitte Canada • Engineering Practice</div>
          </div>
        </div>
        <div style={styles.statsContainer}>
          <div style={styles.statsNumber}>{prompts.length} <span style={{ fontWeight: '400', fontSize: '14px' }}>prompts</span></div>
          <div style={styles.statsLabel}>{categoryCount} categories</div>
        </div>
      </header>

      {/* Read-Only Banner */}
      {READ_ONLY && (
        <div style={styles.readOnlyBanner}>
          <span style={{ fontSize: '18px' }}>ℹ️</span>
          <span>Welcome to the beta! Browse, copy prompts and leave feedback. Editing features coming soon.</span>
        </div>
      )}

      {/* Error */}
      {error && <div style={{ padding: '15px', backgroundColor: '#fff3cd', borderRadius: '6px', marginBottom: '20px', color: '#856404' }}>{error}</div>}

      {/* Controls */}
      <div style={styles.controls}>
        <input type="text" placeholder="Search prompts..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={styles.searchInput} />
        <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} style={styles.select}>
          {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
        </select>
        {!READ_ONLY && <button style={styles.addButton} onClick={() => setShowAddForm(true)}>+ Add Prompt</button>}
      </div>

      {/* Loading */}
      {loading && <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>Loading prompts...</div>}

      {/* Grid */}
      {!loading && (
        <div style={styles.grid}>
          {filteredPrompts.map(prompt => (
            <div key={prompt.id} style={styles.card} onClick={() => setSelectedPrompt(prompt)}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)'; }}>
              <div style={styles.cardCategory}>{prompt.category}</div>
              <h3 style={styles.cardTitle}>{prompt.title}</h3>
              <div style={styles.cardTags}>{prompt.tags?.map((tag, i) => <span key={i} style={styles.tag}>{tag}</span>)}</div>
              <div style={styles.cardFooter}>
                <div style={styles.likeContainer}>
                  <button 
                    style={styles.likeBtn} 
                    onClick={(e) => handleLike(prompt.id, e)}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f0f0f0'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    title="Like"
                  >
                    👍
                  </button>
                  <span style={styles.likeCount}>{prompt.likes || 0}</span>
                  <button 
                    style={styles.likeBtn} 
                    onClick={(e) => handleUnlike(prompt.id, e)}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f0f0f0'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    title="Unlike"
                  >
                    👎
                  </button>
                </div>
                <div style={styles.commentCount}>
                  💬 {prompt.comments?.length || 0}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No Results */}
      {!loading && filteredPrompts.length === 0 && <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>No prompts found matching your search.</div>}

      {/* Detail Modal with Comments */}
      {selectedPrompt && (
        <div style={styles.modal} onClick={() => setSelectedPrompt(null)}>
          <div style={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div>
                <span style={styles.cardCategory}>{selectedPrompt.category}</span>
                <h2 style={{ marginTop: '10px' }}>{selectedPrompt.title}</h2>
              </div>
              <button onClick={() => setSelectedPrompt(null)} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#666' }}>×</button>
            </div>
            <div style={styles.cardTags}>{selectedPrompt.tags?.map((tag, i) => <span key={i} style={styles.tag}>{tag}</span>)}</div>
            <div style={styles.promptContent}>{selectedPrompt.content}</div>
            
            <div style={styles.buttonGroup}>
              <div style={styles.likeButtonGroup}>
                <button 
                  style={styles.likeButtonModal} 
                  onClick={(e) => handleLike(selectedPrompt.id, e)}
                >
                  👍 Like
                </button>
                <span style={{ color: '#666', fontWeight: '600' }}>{selectedPrompt.likes || 0}</span>
                <button 
                  style={styles.likeButtonModal} 
                  onClick={(e) => handleUnlike(selectedPrompt.id, e)}
                >
                  👎 Unlike
                </button>
              </div>
              <button 
                style={{ ...styles.button, backgroundColor: DELOITTE_GREEN, color: 'white' }} 
                onClick={() => handleCopy(selectedPrompt.content, selectedPrompt.id)}
              >
                {copiedId === selectedPrompt.id ? '✓ Copied!' : '📋 Copy Prompt'}
              </button>
              {!READ_ONLY && (
                <>
                  <button style={{ ...styles.button, backgroundColor: '#f0f0f0' }} onClick={() => { setEditingPrompt(selectedPrompt); setShowAddForm(true); setSelectedPrompt(null); }}>✏️ Edit</button>
                  <button style={{ ...styles.button, backgroundColor: '#dc3545', color: 'white' }} onClick={() => handleDeletePrompt(selectedPrompt.id)}>🗑️ Delete</button>
                </>
              )}
            </div>

            {/* Comments Section */}
            <div style={styles.commentsSection}>
              <div style={styles.commentsSectionTitle}>
                💬 Feedback & Comments ({selectedPrompt.comments?.length || 0})
              </div>
              
              {/* Comments List */}
              <div style={styles.commentsList}>
                {selectedPrompt.comments && selectedPrompt.comments.length > 0 ? (
                  selectedPrompt.comments.map((comment, index) => (
                    <div key={index} style={styles.commentItem}>
                      <div style={styles.commentHeader}>
                        <span style={styles.commentAuthor}>{comment.author}</span>
                        <span style={styles.commentDate}>{formatDate(comment.createdAt)}</span>
                      </div>
                      <div style={styles.commentText}>{comment.text}</div>
                    </div>
                  ))
                ) : (
                  <div style={styles.noComments}>No comments yet. Be the first to leave feedback!</div>
                )}
              </div>

              {/* Comment Error */}
              {commentError && (
                <div style={styles.commentError}>{commentError}</div>
              )}

              {/* Add Comment Form */}
              <div style={styles.commentForm}>
                <div style={styles.commentFormTitle}>Leave a Comment</div>
                <div style={styles.commentInputRow}>
                  <input
                    type="text"
                    placeholder="Your name"
                    value={commenterName}
                    onChange={e => setCommenterName(e.target.value)}
                    style={{ ...styles.commentInput, maxWidth: '200px' }}
                  />
                </div>
                <textarea
                  placeholder="Share your feedback, suggestions, or how you used this prompt..."
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  style={styles.commentTextarea}
                />
                <button
                  onClick={() => handleAddComment(selectedPrompt.id)}
                  disabled={!newComment.trim() || !commenterName.trim() || submittingComment}
                  style={{
                    ...styles.commentSubmitBtn,
                    opacity: (!newComment.trim() || !commenterName.trim() || submittingComment) ? 0.5 : 1,
                    cursor: (!newComment.trim() || !commenterName.trim() || submittingComment) ? 'not-allowed' : 'pointer'
                  }}
                >
                  {submittingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Form */}
      {!READ_ONLY && showAddForm && <PromptForm prompt={editingPrompt} onSave={handleSavePrompt} onCancel={() => { setShowAddForm(false); setEditingPrompt(null); }} />}
    </div>
  );
}

export default App;
