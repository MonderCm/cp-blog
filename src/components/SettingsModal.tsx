"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useRef } from "react";
import type { UserProfile } from "@/lib/profile";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onSave: (data: UserProfile) => Promise<{ ok: boolean; error?: string }>;
}

export default function SettingsModal({
  isOpen,
  onClose,
  profile,
  onSave,
}: SettingsModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <SettingsDialog profile={profile} onClose={onClose} onSave={onSave} />
      )}
    </AnimatePresence>
  );
}

function SettingsDialog({
  profile,
  onClose,
  onSave,
}: Omit<SettingsModalProps, "isOpen">) {
  const [form, setForm] = useState<UserProfile>(() => profile);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    if (saving) return;
    setForm(profile);
    setSaveError("");
    onClose();
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("slug", profile.slug);
      const res = await fetch("/api/upload-avatar", {
        method: "POST",
        body: data,
        signal: AbortSignal.timeout(15_000),
      });
      const json = await res.json();
      if (json.url) {
        setForm((current) => ({ ...current, avatar: json.url }));
      } else {
        alert(json.error || "上传失败");
      }
    } catch {
      alert("上传失败");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const result = await onSave(form);
      if (result.ok) {
        onClose();
      } else {
        setSaveError(result.error || "保存失败,请重试");
      }
    } catch {
      setSaveError("网络异常,请稍后重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
          <motion.div
            className="fixed inset-0 bg-black/60 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
          />
          <motion.div
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[calc(100%_-_2rem)] max-w-md"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
          >
            <div className="card p-4 sm:p-6 max-h-[calc(100vh-2rem)] overflow-y-auto">
              <div className="mb-6 border-b pb-4" style={{ borderColor: "var(--surface-border)" }}>
                <h2 className="text-lg font-semibold">个人设置</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">编辑个人资料与竞赛平台账号</p>
              </div>

              <div className="space-y-4">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1.5 block">头像</label>
                      <div className="flex gap-3">
                        <div className="flex-shrink-0">
                          <div
                            className="w-16 h-16 rounded-full overflow-hidden cursor-pointer hover:opacity-80 transition-opacity relative group"
                            style={{ boxShadow: "0 0 0 1px var(--card-border)" }}
                            onClick={() => fileInputRef.current?.click()}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={form.avatar} alt="预览" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px]">更换</div>
                          </div>
                        </div>
                        <div className="flex-1 flex flex-col justify-center">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarUpload}
                            className="hidden"
                          />
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                            className="px-3 py-1.5 text-xs rounded-lg transition-colors disabled:opacity-50 self-start"
                            style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}
                          >{uploading ? "上传中..." : "选择本地图片"}</button>
                          <p className="text-[10px] text-muted-foreground mt-1">支持 JPG、PNG、WebP,最大 5MB</p>
                        </div>
                      </div>
                    </div>

                    <Field label="昵称">
                      <input
                        type="text"
                        value={form.name}
                        onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
                        className="modal-input"
                      />
                    </Field>

                    <Field label="个性签名">
                      <input
                        type="text"
                        value={form.signature}
                        onChange={(e) => setForm((current) => ({ ...current, signature: e.target.value }))}
                        className="modal-input"
                        placeholder="一句简短的签名"
                      />
                    </Field>

                    <div className="pt-4" style={{ borderTop: "1px solid var(--surface-border)" }}>
                      <p className="text-xs text-muted-foreground mb-3">竞赛平台账号</p>

                      <div className="space-y-3">
                        <Field label="Codeforces handle">
                          <input
                            type="text"
                            value={form.cfHandle}
                            onChange={(e) => setForm((current) => ({ ...current, cfHandle: e.target.value }))}
                            className="modal-input font-mono"
                            placeholder="tourist"
                          />
                        </Field>

                        <Field label="AtCoder handle">
                          <input
                            type="text"
                            value={form.atcHandle}
                            onChange={(e) => setForm((current) => ({ ...current, atcHandle: e.target.value }))}
                            className="modal-input font-mono"
                            placeholder="tourist"
                          />
                        </Field>

                        <Field label="牛客网 UID">
                          <input
                            type="text"
                            value={form.ncHandle}
                            onChange={(e) => setForm((current) => ({ ...current, ncHandle: e.target.value }))}
                            className="modal-input font-mono"
                            placeholder="123456"
                          />
                        </Field>
                      </div>
                    </div>
                  </div>

                  {saveError && (
                    <div className="mt-5 text-xs text-red-500" role="alert">
                      {saveError}
                    </div>
                  )}
                  <div className={`flex gap-3 ${saveError ? "mt-3" : "mt-6"}`}>
                    <button
                      onClick={handleClose}
                      disabled={saving}
                      className="flex-1 px-4 py-2 text-sm rounded-lg transition-colors"
                      style={{ background: "var(--surface-bg)" }}
                    >取消</button>
                    <button
                      onClick={handleSave}
                      disabled={saving || uploading}
                      className="flex-1 px-4 py-2 text-sm rounded-lg transition-colors disabled:opacity-50"
                      style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}
                    >{saving ? "保存中..." : "保存"}</button>
                  </div>
            </div>
          </motion.div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}
