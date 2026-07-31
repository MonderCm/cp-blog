import type {
  Contest,
  PlatformCapability,
  PlatformDescriptor,
  RatingPoint,
  RatingSummary,
  Result,
  Submission,
  UserProfile,
} from "../domain";

export interface RequestContext {
  signal?: AbortSignal;
  forceRefresh?: boolean;
}

export interface SubmissionQuery {
  since?: string;
  limit?: number;
}

export interface ContestQuery {
  from: string;
  to: string;
}

export interface PlatformAdapter {
  readonly descriptor: PlatformDescriptor;

  supports(capability: PlatformCapability): boolean;
  getProfile(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<UserProfile>>;
  getRating(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingSummary>>;
  getRatingHistory(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingPoint[]>>;
  getSubmissions(
    handle: string,
    query?: SubmissionQuery,
    context?: RequestContext,
  ): Promise<Result<Submission[]>>;
  getContests(
    query: ContestQuery,
    context?: RequestContext,
  ): Promise<Result<Contest[]>>;
}

export abstract class BasePlatformAdapter implements PlatformAdapter {
  abstract readonly descriptor: PlatformDescriptor;

  supports(capability: PlatformCapability): boolean {
    return this.descriptor.capabilities.has(capability);
  }

  abstract getProfile(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<UserProfile>>;
  abstract getRating(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingSummary>>;
  abstract getRatingHistory(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingPoint[]>>;
  abstract getSubmissions(
    handle: string,
    query?: SubmissionQuery,
    context?: RequestContext,
  ): Promise<Result<Submission[]>>;
  abstract getContests(
    query: ContestQuery,
    context?: RequestContext,
  ): Promise<Result<Contest[]>>;
}
