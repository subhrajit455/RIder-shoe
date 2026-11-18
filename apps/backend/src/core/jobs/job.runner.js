const Job = require('./job.model');
const { JOB_STATUS } = require('@younora/shared-constants');
const logger = require('../logger');

class JobRunner {
  constructor() {
    this.handlers = new Map();
    this.timer = null;
    this.isProcessing = false;
  }

  /**
   * Register a job type handler
   * @param {string} type
   * @param {Function} handler - async (payload, job) => any
   */
  registerHandler(type, handler) {
    if (typeof handler !== 'function') {
      throw new Error(`Handler for job type '${type}' must be a function`);
    }
    this.handlers.set(type, handler);
  }

  /**
   * Enqueue a new background job with deduplication and scheduling
   * @param {Object} options
   * @param {string} options.type
   * @param {Object} [options.payload]
   * @param {string} [options.idempotencyKey]
   * @param {Date|number} [options.runAt]
   * @param {number} [options.maxAttempts=5]
   * @returns {Promise<Job>}
   */
  async enqueue({ type, payload = {}, idempotencyKey = null, runAt = new Date(), maxAttempts = 5 }) {
    if (!type) {
      throw new Error('Job type is required');
    }

    if (idempotencyKey) {
      const existing = await Job.findOne({ idempotencyKey });
      if (existing) {
        logger.debug({ idempotencyKey, type }, 'Duplicate job enqueue prevented by idempotencyKey');
        return existing;
      }
    }

    return Job.create({
      type,
      payload,
      idempotencyKey,
      runAt: new Date(runAt),
      maxAttempts,
      status: JOB_STATUS.PENDING,
    });
  }

  /**
   * Atomically acquires and processes the next pending job
   * @returns {Promise<Job|null>}
   */
  async processNextJob() {
    const now = new Date();
    const lockExpiry = new Date(now.getTime() - 5 * 60 * 1000); // 5 min lock timeout

    // Find and atomically lock next runnable pending job
    const job = await Job.findOneAndUpdate(
      {
        status: JOB_STATUS.PENDING,
        runAt: { $lte: now },
        $or: [{ lockedAt: null }, { lockedAt: { $lt: lockExpiry } }],
      },
      {
        $set: {
          status: JOB_STATUS.RUNNING,
          lockedAt: now,
        },
        $inc: { attempts: 1 },
      },
      {
        new: true,
        sort: { runAt: 1, createdAt: 1 },
      }
    );

    if (!job) {
      return null;
    }

    return this.executeJob(job);
  }

  /**
   * Execute a specific locked job
   * @param {Job} job
   * @returns {Promise<Job>}
   */
  async executeJob(jobOrDescriptor) {
    let job = jobOrDescriptor;
    if (!job || typeof job.save !== 'function') {
      job = await this.enqueue({
        type: jobOrDescriptor.type,
        payload: jobOrDescriptor.payload || {},
      });
    }

    if (job.status !== JOB_STATUS.RUNNING) {
      job.status = JOB_STATUS.RUNNING;
      job.lockedAt = new Date();
      job.attempts = (job.attempts || 0) + 1;
    }

    const handler = this.handlers.get(job.type);

    if (!handler) {
      const errorMsg = `No registered handler found for job type '${job.type}'`;
      logger.error({ jobId: job._id, type: job.type }, errorMsg);
      job.status = JOB_STATUS.FAILED;
      job.lastError = errorMsg;
      job.lockedAt = null;
      await job.save();
      return job;
    }

    try {
      logger.info({ jobId: job._id, type: job.type, attempt: job.attempts }, 'Processing background job');
      const result = await handler(job.payload, job);

      job.status = JOB_STATUS.DONE;
      job.result = result;
      job.completedAt = new Date();
      job.lockedAt = null;
      job.lastError = null;
      await job.save();

      logger.info({ jobId: job._id, type: job.type }, 'Background job completed successfully');
      return job;
    } catch (err) {
      const errorMsg = err.message || 'Job execution failed with unknown error';
      logger.warn({ jobId: job._id, type: job.type, attempt: job.attempts, err: errorMsg }, 'Job execution failed');

      if (job.attempts >= job.maxAttempts) {
        job.status = JOB_STATUS.FAILED;
        job.lockedAt = null;
        job.lastError = errorMsg;
        await job.save();
        logger.error({ jobId: job._id, type: job.type, attempts: job.attempts }, 'Job permanently failed after reaching max attempts');
      } else {
        // Exponential backoff: 2s, 4s, 8s, 16s... capped at 1 hour
        const delaySeconds = Math.min(Math.pow(2, job.attempts), 3600);
        job.status = JOB_STATUS.PENDING;
        job.runAt = new Date(Date.now() + delaySeconds * 1000);
        job.lockedAt = null;
        job.lastError = errorMsg;
        await job.save();
      }

      return job;
    }
  }

  /**
   * Process a batch of pending jobs
   * @param {number} [limit=10]
   * @returns {Promise<number>} Count of processed jobs
   */
  async processPendingJobs(limit = 10) {
    let processed = 0;
    while (processed < limit) {
      const job = await this.processNextJob();
      if (!job) break;
      processed += 1;
    }
    return processed;
  }

  startPolling(intervalMs = 5000) {
    if (this.timer) return;
    this.timer = setInterval(async () => {
      if (this.isProcessing) return;
      this.isProcessing = true;
      try {
        await this.processPendingJobs(5);
      } catch (err) {
        logger.error({ err }, 'Error during background job runner polling');
      } finally {
        this.isProcessing = false;
      }
    }, intervalMs);
  }

  stopPolling() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

const jobRunner = new JobRunner();

module.exports = jobRunner;
module.exports.JobRunner = JobRunner;
