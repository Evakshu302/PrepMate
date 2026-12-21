import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const bookmarksApi = {
  async list(params = {}) {
    return unwrap(await api.get('/bookmarks', { params: cleanQueryParams(params) }));
  },

  async add(questionId) {
    return unwrap(await api.post('/bookmarks', { itemType: 'question', itemId: questionId })).bookmark;
  },

  async remove(bookmarkId) {
    return unwrap(await api.delete(`/bookmarks/${encodeURIComponent(bookmarkId)}`));
  },

  async removeByQuestion(questionId) {
    return unwrap(await api.delete(`/bookmarks/question/${encodeURIComponent(questionId)}`));
  },
};
