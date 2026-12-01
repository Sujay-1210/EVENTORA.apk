import React, { useState } from 'react';
import { Check, Globe, LogOut, Shield, Trash2, UserCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { updateUserProfile } from '../services/firestoreService';
import type { SupportedLanguage, UserAccount } from '../types/hospitality';

interface AccountSettingsPanelProps {
  authUser: User;
  userAccount: UserAccount;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onSignOut: () => Promise<void>;
}

export const AccountSettingsPanel: React.FC<AccountSettingsPanelProps> = ({
  authUser,
  userAccount,
  language,
  onLanguageChange,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(userAccount.fullName || '');
  const [phone, setPhone] = useState(userAccount.phone || '');
  const [country, setCountry] = useState(userAccount.country || 'International');
  const [consentAnalytics, setConsentAnalytics] = useState(userAccount.consentAnalytics ?? true);
  const [consentMarketing, setConsentMarketing] = useState(userAccount.consentMarketing ?? false);
  const [consentBiometricOptIn, setConsentBiometricOptIn] = useState(userAccount.consentBiometricOptIn ?? false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    try {
      await updateUserProfile(authUser.uid, {
        fullName,
        phone,
        country,
        preferredLanguage: language,
        consentAnalytics,
        consentMarketing,
        consentBiometricOptIn,
      });
      setSavedNotice('Account preferences and privacy consents saved to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccountData = async () => {
    try {
      await deleteDoc(doc(db, 'users', authUser.uid));
      await onSignOut();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${authUser.uid}`);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="font-display text-3xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
          Account, Identity &amp; Privacy Consents
        </h2>
        <p className="mt-1 text-sm text-[#78818D] dark:text-[#9CA7B8]">
          Manage your verified Google identity, international preferences, and consent settings.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm text-[#182333] dark:text-[#F4F3EE]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
              Verified Email
            </label>
            <input
              type="email"
              disabled
              value={authUser.email || ''}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#14243A]/10 dark:border-white/10 bg-[#F1F2F4] dark:bg-[#0B131E]/60 text-sm text-[#78818D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
              Mobile Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+41 44 555 0192"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm text-[#182333] dark:text-[#F4F3EE]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
              Country / Region
            </label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm text-[#182333] dark:text-[#F4F3EE]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
              Preferred Language
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-[#78818D] absolute left-3 top-3" />
              <select
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm text-[#182333] dark:text-[#F4F3EE]"
              >
                <option value="en">English (International)</option>
                <option value="fr">Français</option>
                <option value="es">Español</option>
                <option value="ja">日本語</option>
                <option value="ar">العربية</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8] mb-1.5">
              Digital Guest ID &amp; Assigned Role
            </label>
            <div className="px-3.5 py-2.5 rounded-lg border border-[#14243A]/10 dark:border-white/10 bg-[#F1F2F4] dark:bg-[#0B131E]/60 text-xs font-mono-tabular text-[#182333] dark:text-[#F4F3EE] flex items-center justify-between">
              <span>{userAccount.digitalGuestId || 'GST-PENDING'}</span>
              <span className="text-[#C9A96E] font-semibold uppercase">{userAccount.role.replace('_', ' ')}</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#14243A]/10 dark:border-white/10 space-y-3">
          <h3 className="text-sm font-semibold text-[#182333] dark:text-[#F4F3EE] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#C9A96E]" />
            Privacy &amp; Identity Consents
          </h3>
          <label className="flex items-start gap-3 text-sm text-[#182333] dark:text-[#F4F3EE] cursor-pointer">
            <input
              type="checkbox"
              checked={consentAnalytics}
              onChange={(e) => setConsentAnalytics(e.target.checked)}
              className="mt-1 accent-[#14243A]"
            />
            <span>
              Personalized stay recommendations and room preference memory across EVENTORA properties.
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-[#182333] dark:text-[#F4F3EE] cursor-pointer">
            <input
              type="checkbox"
              checked={consentMarketing}
              onChange={(e) => setConsentMarketing(e.target.checked)}
              className="mt-1 accent-[#14243A]"
            />
            <span>
              Curated seasonal invitations and dining salon announcements.
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-[#182333] dark:text-[#F4F3EE] cursor-pointer">
            <input
              type="checkbox"
              checked={consentBiometricOptIn}
              onChange={(e) => setConsentBiometricOptIn(e.target.checked)}
              className="mt-1 accent-[#14243A]"
            />
            <span>
              Optional express facial verification consent for partner arrival desks (manual QR/passport check-in always remains available without biometric enrollment).
            </span>
          </label>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 text-xs text-[#23865B] bg-[#23865B]/10 px-4 py-2.5 rounded-lg">
            <Check className="w-4 h-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-medium text-[#182333] dark:text-[#F4F3EE] hover:bg-[#14243A]/5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#182333] dark:text-[#F4F3EE] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#C9A96E]" />
              Active Session &amp; Authentication Provider
            </h3>
            <p className="text-xs text-[#78818D] dark:text-[#9CA7B8] mt-1">
              Signed in via Firebase Google Authentication · Verified Email: {authUser.emailVerified ? 'Yes' : 'Pending'} · UID {authUser.uid.slice(0, 10)}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#14243A]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#D94B4B]">Delete Profile Record</p>
            <p className="text-xs text-[#78818D] dark:text-[#9CA7B8]">
              Removes your user profile document from Firestore and signs out this session.
            </p>
          </div>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D94B4B]/40 text-xs font-medium text-[#D94B4B] hover:bg-[#D94B4B]/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Request Account Deletion
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2 rounded-lg border border-[#14243A]/20 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAccountData()}
                className="px-4 py-2 rounded-lg bg-[#D94B4B] text-white text-xs font-medium cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
