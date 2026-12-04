import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  canInviteCaregivers,
  canManageCareRecipients,
  createCareRecipient,
  createUser,
  deleteCareRecipient,
  getAppSession,
  getRecentCareRecipientIds,
  setActiveCareRecipientId,
  updateCareRecipient,
  listUsersByHousehold,
} from '../../db';
import { PROFILE_TYPE_LABELS, profileSectionTint } from '../../profile';
import type {
  CareRecipient,
  Household,
  ProfileType,
  User,
} from '../../types/models';
import { AidAmiTheme, px } from '../../theme/AidAmiTheme';
import {
  Avatar,
  careRecipientDisplayName,
  CareRecipientSelector,
  ProfileTypePicker,
  ScreenHeader,
  SectionHeader,
} from '../../ui';

const ROLE_LABEL: Record<string, string> = {
  admin: 'Aidant principal',
  caregiver: 'Aidant secondaire',
  aesh: 'AESH',
};

type RecipientFormState = {
  firstName: string;
  lastName: string;
  profileType: ProfileType;
  notes: string;
};

const EMPTY_FORM: RecipientFormState = {
  firstName: '',
  lastName: '',
  profileType: 'MIXED',
  notes: '',
};

export function HouseholdScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [recipients, setRecipients] = useState<CareRecipient[]>([]);
  const [activeRecipient, setActiveRecipient] = useState<CareRecipient | null>(
    null,
  );
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [recipientFormMode, setRecipientFormMode] = useState<
    'closed' | 'create' | 'edit'
  >('closed');
  const [recipientForm, setRecipientForm] =
    useState<RecipientFormState>(EMPTY_FORM);

  const canManageRecipients = canManageCareRecipients(activeUser);
  const canInvite = canInviteCaregivers(activeUser);

  const load = useCallback(async () => {
    try {
      setError(null);
      const session = await getAppSession();
      const list = await listUsersByHousehold(session.household.id);
      setHousehold(session.household);
      setActiveUser(session.activeUser);
      setUsers(list);
      setRecipients(session.careRecipients);
      setActiveRecipient(session.careRecipient);
      setRecentIds(getRecentCareRecipientIds());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const onSelectRecipient = (recipient: CareRecipient) => {
    setActiveCareRecipientId(recipient.id);
    setActiveRecipient(recipient);
    setRecentIds(getRecentCareRecipientIds());
    setRecipientFormMode('closed');
  };

  const openCreateRecipient = () => {
    setRecipientForm(EMPTY_FORM);
    setRecipientFormMode('create');
  };

  const openEditRecipient = () => {
    if (!activeRecipient) return;
    setRecipientForm({
      firstName: activeRecipient.first_name,
      lastName: activeRecipient.last_name ?? '',
      profileType: activeRecipient.profile_type,
      notes: activeRecipient.notes ?? '',
    });
    setRecipientFormMode('edit');
  };

  const onSaveRecipientForm = async () => {
    if (!household || !recipientForm.firstName.trim() || saving) return;
    if (!canManageRecipients) {
      setError('Seul l’aidant principal peut gérer les proches.');
      return;
    }
    setSaving(true);
    try {
      if (recipientFormMode === 'create') {
        const created = await createCareRecipient({
          household_id: household.id,
          first_name: recipientForm.firstName,
          last_name: recipientForm.lastName,
          profile_type: recipientForm.profileType,
          notes: recipientForm.notes.trim() || null,
        });
        setActiveCareRecipientId(created.id);
      } else if (recipientFormMode === 'edit' && activeRecipient) {
        await updateCareRecipient(activeRecipient.id, {
          first_name: recipientForm.firstName,
          last_name: recipientForm.lastName,
          profile_type: recipientForm.profileType,
          notes: recipientForm.notes.trim() || null,
        });
      }
      setRecipientFormMode('closed');
      setRecipientForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const onChangeProfileType = async (type: ProfileType) => {
    if (
      !activeRecipient ||
      !canManageRecipients ||
      savingProfile ||
      type === activeRecipient.profile_type
    ) {
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateCareRecipient(activeRecipient.id, {
        profile_type: type,
      });
      if (updated) {
        setActiveCareRecipientId(updated.id);
        setActiveRecipient(updated);
        setRecipients((prev) =>
          prev.map((row) => (row.id === updated.id ? updated : row)),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const confirmArchiveRecipient = () => {
    if (!activeRecipient || !canManageRecipients) return;
    const label = careRecipientDisplayName(activeRecipient);
    Alert.alert(
      'Archiver ce proche ?',
      `${label} ne sera plus proposé dans le sélecteur. Les données liées restent en local.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Archiver',
          style: 'destructive',
          onPress: () => void onArchiveRecipient(),
        },
      ],
    );
  };

  const onArchiveRecipient = async () => {
    if (!activeRecipient || !canManageRecipients || saving) return;
    setSaving(true);
    try {
      const archivedId = activeRecipient.id;
      await deleteCareRecipient(archivedId);
      const next =
        recipients.find((row) => row.id !== archivedId) ?? null;
      if (next) {
        setActiveCareRecipientId(next.id);
      }
      setRecipientFormMode('closed');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const onAddCaregiver = async () => {
    if (!household || !name.trim() || !email.trim() || saving) return;
    if (!canInvite) {
      setError('Seul l’aidant principal peut inviter un aidant.');
      return;
    }
    setSaving(true);
    try {
      await createUser({
        household_id: household.id,
        full_name: name.trim(),
        email: email.trim(),
        role: 'caregiver',
      });
      setName('');
      setEmail('');
      setInviteOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, 24) + 16,
          paddingBottom: Math.max(insets.bottom, 24) + 24,
        },
      ]}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel="Module Foyer"
    >
      <ScreenHeader
        title="Foyer"
        subtitle="Gérez les aidants, les proches et leurs profils"
      />

      {loading ? (
        <ActivityIndicator color={AidAmiTheme.colors.accent} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : household ? (
        <>
          <SectionHeader title="Proches accompagnés" count={recipients.length} />
          <View
            style={[
              styles.profileCard,
              activeRecipient
                ? {
                    backgroundColor: profileSectionTint(
                      activeRecipient.profile_type,
                    ),
                  }
                : null,
            ]}
          >
            {recipients.length === 0 ? (
              <Text style={styles.emptyInline}>Aucun proche pour le moment.</Text>
            ) : (
              <>
                <CareRecipientSelector
                  recipients={recipients}
                  activeId={activeRecipient?.id ?? ''}
                  onSelect={onSelectRecipient}
                  disabled={savingProfile || saving}
                  recentIds={recentIds}
                />
                {activeRecipient ? (
                  <View style={styles.typeBlock}>
                    <Text style={styles.typeTitle}>
                      Type de profil —{' '}
                      {careRecipientDisplayName(activeRecipient)}
                    </Text>
                    <Text style={styles.typeMeta}>
                      Actuel :{' '}
                      {PROFILE_TYPE_LABELS[activeRecipient.profile_type]}
                    </Text>
                    <ProfileTypePicker
                      selected={activeRecipient.profile_type}
                      onSelect={(type) => void onChangeProfileType(type)}
                      disabled={savingProfile || !canManageRecipients}
                    />
                    {!canManageRecipients ? (
                      <Text style={styles.roleHint}>
                        Seul l’aidant principal peut modifier le profil.
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </>
            )}

            {canManageRecipients ? (
              <View style={styles.recipientActions}>
                {recipientFormMode === 'closed' ? (
                  <>
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryAction,
                        pressed && styles.pressed,
                      ]}
                      onPress={openCreateRecipient}
                      accessibilityRole="button"
                      accessibilityLabel="Ajouter un proche"
                    >
                      <Text style={styles.secondaryActionLabel}>
                        + Ajouter un proche
                      </Text>
                    </Pressable>
                    {activeRecipient ? (
                      <>
                        <Pressable
                          style={({ pressed }) => [
                            styles.secondaryAction,
                            pressed && styles.pressed,
                          ]}
                          onPress={openEditRecipient}
                          accessibilityRole="button"
                          accessibilityLabel="Modifier le proche actif"
                        >
                          <Text style={styles.secondaryActionLabel}>
                            Modifier
                          </Text>
                        </Pressable>
                        <Pressable
                          style={({ pressed }) => [
                            styles.dangerAction,
                            pressed && styles.pressed,
                          ]}
                          onPress={confirmArchiveRecipient}
                          accessibilityRole="button"
                          accessibilityLabel="Archiver le proche actif"
                        >
                          <Text style={styles.dangerActionLabel}>Archiver</Text>
                        </Pressable>
                      </>
                    ) : null}
                  </>
                ) : (
                  <View style={styles.formCardInner}>
                    <Text style={styles.formTitle}>
                      {recipientFormMode === 'create'
                        ? 'Nouveau proche'
                        : 'Modifier le proche'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Prénom"
                      placeholderTextColor={AidAmiTheme.colors.textMuted}
                      value={recipientForm.firstName}
                      onChangeText={(firstName) =>
                        setRecipientForm((prev) => ({ ...prev, firstName }))
                      }
                      accessibilityLabel="Prénom du proche"
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Nom (optionnel)"
                      placeholderTextColor={AidAmiTheme.colors.textMuted}
                      value={recipientForm.lastName}
                      onChangeText={(lastName) =>
                        setRecipientForm((prev) => ({ ...prev, lastName }))
                      }
                      accessibilityLabel="Nom du proche"
                    />
                    <Text style={styles.formLabel}>Type de profil</Text>
                    <ProfileTypePicker
                      selected={recipientForm.profileType}
                      onSelect={(profileType) =>
                        setRecipientForm((prev) => ({ ...prev, profileType }))
                      }
                      disabled={saving}
                      showHint={false}
                    />
                    <TextInput
                      style={[styles.input, styles.notesInput]}
                      placeholder="Notes (optionnel)"
                      placeholderTextColor={AidAmiTheme.colors.textMuted}
                      value={recipientForm.notes}
                      onChangeText={(notes) =>
                        setRecipientForm((prev) => ({ ...prev, notes }))
                      }
                      multiline
                      accessibilityLabel="Notes sur le proche"
                    />
                    <Pressable
                      style={({ pressed }) => [
                        styles.button,
                        (!recipientForm.firstName.trim() || saving) &&
                          styles.buttonDisabled,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => void onSaveRecipientForm()}
                      disabled={!recipientForm.firstName.trim() || saving}
                      accessibilityRole="button"
                      accessibilityLabel="Enregistrer le proche"
                    >
                      <Text style={styles.buttonLabel}>
                        {saving ? 'Enregistrement…' : 'Enregistrer'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        setRecipientFormMode('closed');
                        setRecipientForm(EMPTY_FORM);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Annuler le formulaire proche"
                    >
                      <Text style={styles.secondaryLabel}>Annuler</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.roleHint}>
                Consultation seule — l’aidant principal gère les proches.
              </Text>
            )}
          </View>

          <SectionHeader title="Aidants actifs" count={users.length} />
          <View style={styles.listCard}>
            {users.length === 0 ? (
              <Text style={styles.emptyInline}>Aucun aidant pour le moment.</Text>
            ) : (
              users.map((user, index) => (
                <View key={user.id}>
                  {index > 0 ? <View style={styles.divider} /> : null}
                  <View style={styles.personRow}>
                    <Avatar name={user.full_name} id={user.id} size={48} />
                    <View style={styles.personText}>
                      <Text style={styles.personName}>{user.full_name}</Text>
                      <Text style={styles.personMeta}>
                        {ROLE_LABEL[user.role ?? ''] ?? user.role ?? 'Aidant'}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          <SectionHeader
            title="Invitations en attente"
            count={1}
            badgeColor={AidAmiTheme.colors.pending}
          />
          <View style={styles.listCard}>
            <Text style={styles.inviteText}>
              Code foyer « {household.invite_code} » — partagez-le pour
              inviter un aidant.
            </Text>
          </View>

          {canInvite ? (
            inviteOpen ? (
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>Inviter un aidant</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Nom complet"
                  placeholderTextColor={AidAmiTheme.colors.textMuted}
                  value={name}
                  onChangeText={setName}
                  accessibilityLabel="Nom de l'aidant"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  placeholderTextColor={AidAmiTheme.colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  accessibilityLabel="Email de l'aidant"
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    (!name.trim() || !email.trim() || saving) &&
                      styles.buttonDisabled,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => void onAddCaregiver()}
                  disabled={!name.trim() || !email.trim() || saving}
                  accessibilityRole="button"
                  accessibilityLabel="Confirmer l'invitation"
                >
                  <Text style={styles.buttonLabel}>
                    {saving ? 'Ajout…' : 'Confirmer'}
                  </Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setInviteOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Annuler l'invitation"
                >
                  <Text style={styles.secondaryLabel}>Annuler</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.button,
                  pressed && styles.pressed,
                ]}
                onPress={() => setInviteOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Inviter un aidant"
              >
                <Text style={styles.buttonLabel}>+ Inviter un aidant</Text>
              </Pressable>
            )
          ) : (
            <Text style={styles.roleHint}>
              Seul l’aidant principal peut inviter un autre aidant.
            </Text>
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: AidAmiTheme.colors.background,
  },
  content: {
    paddingHorizontal: 24,
  },
  profileCard: {
    backgroundColor: AidAmiTheme.colors.surfaceSoft,
    borderRadius: px(AidAmiTheme.borderRadius.card),
    padding: 16,
    marginBottom: 24,
    ...AidAmiTheme.shadow.card,
  },
  typeBlock: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AidAmiTheme.colors.border,
  },
  typeTitle: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '700',
    color: AidAmiTheme.colors.primary,
    marginBottom: 4,
  },
  typeMeta: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    color: AidAmiTheme.colors.textMuted,
    marginBottom: 10,
  },
  recipientActions: {
    marginTop: 16,
    gap: 8,
  },
  formCardInner: {
    backgroundColor: AidAmiTheme.colors.surface,
    borderRadius: px(AidAmiTheme.borderRadius.card),
    padding: 14,
    gap: 4,
  },
  formLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    fontWeight: '600',
    color: AidAmiTheme.colors.textMuted,
    marginBottom: 6,
    marginTop: 4,
  },
  notesInput: {
    minHeight: 72,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  secondaryAction: {
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    borderRadius: px(AidAmiTheme.borderRadius.button),
    borderWidth: 1,
    borderColor: AidAmiTheme.colors.border,
    backgroundColor: AidAmiTheme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryActionLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '700',
    color: AidAmiTheme.colors.primary,
  },
  dangerAction: {
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    borderRadius: px(AidAmiTheme.borderRadius.button),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  dangerActionLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '700',
    color: AidAmiTheme.colors.emotionalRed,
  },
  roleHint: {
    marginTop: 10,
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    color: AidAmiTheme.colors.textMuted,
    lineHeight:
      px(AidAmiTheme.typography.sizeCaption) *
      AidAmiTheme.typography.lineHeight,
  },
  listCard: {
    backgroundColor: AidAmiTheme.colors.surface,
    borderRadius: px(AidAmiTheme.borderRadius.card),
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginBottom: 24,
    ...AidAmiTheme.shadow.card,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: px(AidAmiTheme.touchTarget.minHeight) + 12,
    paddingVertical: 12,
  },
  personText: {
    flex: 1,
    gap: 2,
  },
  personName: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '700',
    color: AidAmiTheme.colors.primary,
  },
  personMeta: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    color: AidAmiTheme.colors.textMuted,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: AidAmiTheme.colors.border,
  },
  inviteText: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    lineHeight:
      px(AidAmiTheme.typography.sizeBody) * AidAmiTheme.typography.lineHeight,
    color: AidAmiTheme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: 18,
    paddingHorizontal: 8,
  },
  emptyInline: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    color: AidAmiTheme.colors.textMuted,
    paddingVertical: 18,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: AidAmiTheme.colors.surface,
    borderRadius: px(AidAmiTheme.borderRadius.card),
    padding: 16,
    marginBottom: 12,
    ...AidAmiTheme.shadow.card,
  },
  formTitle: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeSubTitle),
    fontWeight: '700',
    color: AidAmiTheme.colors.primary,
    marginBottom: 12,
  },
  input: {
    backgroundColor: AidAmiTheme.colors.chipInactive,
    borderRadius: px(AidAmiTheme.borderRadius.button),
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    paddingHorizontal: 16,
    marginBottom: 10,
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    color: AidAmiTheme.colors.textPrimary,
  },
  button: {
    backgroundColor: AidAmiTheme.colors.accent,
    borderRadius: px(AidAmiTheme.borderRadius.button),
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  buttonLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '700',
    color: AidAmiTheme.colors.onAccent,
  },
  secondaryButton: {
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  secondaryLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '600',
    color: AidAmiTheme.colors.textMuted,
  },
  error: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    color: AidAmiTheme.colors.emotionalRed,
  },
});
