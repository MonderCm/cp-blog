"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  REGISTRATION_BRIDGE,
  contestRegistrationId,
  normalizeRegistrationResults,
  type ContestRegistrationStatus,
  type RegistrationCheckResult,
  type RegistrationContestRef,
} from "@/lib/contest-registration";

interface ContestRegistrationBridgeProps {
  contests: Omit<RegistrationContestRef, "id">[];
  onStatusChange: (statuses: Record<string, RegistrationCheckResult>) => void;
}

const RESPONSE_TIMEOUT_MS = 12_000;

export default function ContestRegistrationBridge({ contests, onStatusChange }: ContestRegistrationBridgeProps) {
  const [checking, setChecking] = useState(false);
  const [bridgeAvailable, setBridgeAvailable] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef("");
  const requestIdsRef = useRef(new Set<string>());

  const requests = useMemo<RegistrationContestRef[]>(() => contests.map((contest) => ({
    ...contest,
    id: contestRegistrationId(contest.platform, contest.url),
  })), [contests]);

  const finish = useCallback(() => {
    setChecking(false);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || data.type !== REGISTRATION_BRIDGE.responseType) return;
      setBridgeAvailable(true);
      if (data.requestId !== requestIdRef.current) return;
      const normalized = normalizeRegistrationResults(requestIdsRef.current, data.results);
      const next: Record<string, RegistrationCheckResult> = {};
      for (const result of normalized) next[result.id] = result;
      onStatusChange(next);
      finish();
    };
    window.addEventListener("message", handleMessage);
    window.postMessage({ type: REGISTRATION_BRIDGE.requestType, version: REGISTRATION_BRIDGE.protocolVersion, action: "ping" }, window.location.origin);
    return () => {
      window.removeEventListener("message", handleMessage);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [finish, onStatusChange]);

  const check = useCallback(() => {
    if (requests.length === 0) return;
    const requestId = crypto.randomUUID();
    requestIdRef.current = requestId;
    requestIdsRef.current = new Set(requests.map((request) => request.id));
    setChecking(true);
    window.postMessage({
      type: REGISTRATION_BRIDGE.requestType,
      version: REGISTRATION_BRIDGE.protocolVersion,
      action: "check",
      requestId,
      contests: requests,
    }, window.location.origin);
    timeoutRef.current = setTimeout(finish, RESPONSE_TIMEOUT_MS);
  }, [finish, requests]);

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <span className="text-[11px] text-muted-foreground">
        {bridgeAvailable ? "报名检测扩展已连接" : "未连接报名检测扩展"}
      </span>
      <button type="button" className="capsule" onClick={check} disabled={checking || requests.length === 0}>
        {checking ? "正在确认" : "确认报名状态"}
      </button>
    </div>
  );
}

export function registrationStatusLabel(status: ContestRegistrationStatus): string {
  if (status === "registered") return "已报名";
  if (status === "unregistered") return "未报名";
  return "无法确认";
}
