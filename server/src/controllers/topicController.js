import * as topicService from '../services/topicService.js';

export async function list(req, res, next) {
  try {
    const data = await topicService.listTopics(req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getBySlug(req, res, next) {
  try {
    const topic = await topicService.getTopicBySlug(req.params.slug);
    return res.json({ success: true, data: { topic } });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const topic = await topicService.createTopic(req.validatedBody);
    return res.status(201).json({ success: true, data: { message: 'Topic created successfully', topic } });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const topic = await topicService.updateTopic(req.params.id, req.validatedBody);
    return res.json({ success: true, data: { message: 'Topic updated successfully', topic } });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    await topicService.deleteTopic(req.params.id);
    return res.json({ success: true, data: { message: 'Topic deleted successfully' } });
  } catch (err) {
    return next(err);
  }
}
