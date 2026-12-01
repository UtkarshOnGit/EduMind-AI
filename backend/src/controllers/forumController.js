import ForumMessage from '../models/ForumMessage.js';

/**
 * @desc    Get all forum messages for a course (chronological order)
 * @route   GET /api/v1/courses/:courseId/forum
 * @access  Private (Course professor or enrolled student)
 */
export const getCourseMessages = async (req, res) => {
  try {
    const { courseId } = req.params;

    const messages = await ForumMessage.find({ courseId })
      .populate('sender', 'name email role')
      .populate('pinnedBy', 'name role')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      count: messages.length,
      data: messages
    });
  } catch (error) {
    console.error('[Get Forum Messages Error]:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching forum messages'
    });
  }
};

/**
 * @desc    Send a new message to the course discussion forum
 * @route   POST /api/v1/courses/:courseId/forum
 * @access  Private (Course professor or enrolled student)
 */
export const sendCourseMessage = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { content, isPinned } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message content cannot be empty'
      });
    }

    // Only professors can initially mark a message as pinned
    const canPin = req.user.role === 'professor' && Boolean(isPinned);

    const message = await ForumMessage.create({
      courseId,
      sender: req.user._id,
      content: content.trim(),
      isPinned: canPin,
      pinnedAt: canPin ? new Date() : null,
      pinnedBy: canPin ? req.user._id : null
    });

    await message.populate('sender', 'name email role');
    if (canPin) {
      await message.populate('pinnedBy', 'name role');
    }

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('[Send Forum Message Error]:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error sending message'
    });
  }
};

/**
 * @desc    Delete a forum message (author can delete their own; professor can delete any)
 * @route   DELETE /api/v1/courses/:courseId/forum/:messageId
 * @access  Private (Message author or course professor)
 */
export const deleteCourseMessage = async (req, res) => {
  try {
    const { courseId, messageId } = req.params;

    const message = await ForumMessage.findOne({ _id: messageId, courseId });
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found in this course'
      });
    }

    const isCourseProfessor =
      req.user.role === 'professor' &&
      req.course.professor.toString() === req.user._id.toString();

    const isMessageSender =
      message.sender.toString() === req.user._id.toString();

    // Students can only delete their own messages.
    // Course professors can delete any message in this course.
    if (!isCourseProfessor && !isMessageSender) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are only allowed to delete your own messages'
      });
    }

    await ForumMessage.deleteOne({ _id: messageId });

    res.status(200).json({
      success: true,
      message: 'Message deleted successfully',
      data: { _id: messageId }
    });
  } catch (error) {
    console.error('[Delete Forum Message Error]:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error deleting message'
    });
  }
};

/**
 * @desc    Toggle pin status for a forum message (Professor only)
 * @route   PATCH /api/v1/courses/:courseId/forum/:messageId/pin
 * @access  Private (Course professor only)
 */
export const togglePinMessage = async (req, res) => {
  try {
    const { courseId, messageId } = req.params;

    const isCourseProfessor =
      req.user.role === 'professor' &&
      req.course.professor.toString() === req.user._id.toString();

    if (!isCourseProfessor) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only the course professor can pin or unpin messages'
      });
    }

    const message = await ForumMessage.findOne({ _id: messageId, courseId });
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found in this course'
      });
    }

    const willBePinned = !message.isPinned;
    message.isPinned = willBePinned;
    message.pinnedAt = willBePinned ? new Date() : null;
    message.pinnedBy = willBePinned ? req.user._id : null;

    await message.save();
    await message.populate('sender', 'name email role');
    if (willBePinned) {
      await message.populate('pinnedBy', 'name role');
    }

    res.status(200).json({
      success: true,
      message: willBePinned ? 'Message pinned successfully' : 'Message unpinned successfully',
      data: message
    });
  } catch (error) {
    console.error('[Toggle Pin Message Error]:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error updating pin status'
    });
  }
};

