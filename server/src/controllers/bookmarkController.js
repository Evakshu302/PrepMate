import * as bookmarkService from '../services/bookmarkService.js';

export async function list(req, res, next) {
  try {
    const data = await bookmarkService.listUserBookmarks(req.user._id, req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const bookmark = await bookmarkService.addQuestionBookmark(req.user._id, req.validatedBody.itemId);
    return res.status(201).json({
      success: true,
      data: { message: 'Question bookmarked successfully', bookmark },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await bookmarkService.removeBookmarkById(req.user._id, req.user.role, req.params.id);
    return res.json({
      success: true,
      data: { message: 'Bookmark removed successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeByQuestion(req, res, next) {
  try {
    const result = await bookmarkService.removeQuestionBookmark(req.user._id, req.params.questionId);
    return res.json({
      success: true,
      data: { message: 'Bookmark removed successfully', ...result },
    });
  } catch (err) {
    return next(err);
  }
}
