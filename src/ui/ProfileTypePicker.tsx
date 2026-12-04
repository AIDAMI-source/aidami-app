import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  PROFILE_TYPE_HINTS,
  PROFILE_TYPE_LABELS,
  PROFILE_TYPES,
  profileChipSelected,
} from '../profile';
import type { CareRecipient, ProfileType } from '../types/models';
import { AidAmiTheme, px } from '../theme/AidAmiTheme';

import { Avatar } from './Avatar';
import { careRecipientDisplayName } from './format';

type ProfileTypePickerProps = {
  selected: ProfileType;
  onSelect: (type: ProfileType) => void;
  disabled?: boolean;
  /** When true, show short guidance under the selected type. */
  showHint?: boolean;
};

/**
 * Accessible French profile-type chips (≥48px). Persist via caller → care_recipients repo.
 * Pastels différenciés : pêche Alzheimer, menthe TSA, bleu-vert Mixte.
 */
export function ProfileTypePicker({
  selected,
  onSelect,
  disabled = false,
  showHint = true,
}: ProfileTypePickerProps) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Type de profil du proche"
    >
      <View style={styles.chipRow}>
        {PROFILE_TYPES.map((type) => {
          const isSelected = type === selected;
          const selectedBg = profileChipSelected(type);
          return (
            <Pressable
              key={type}
              style={({ pressed }) => [
                styles.chip,
                isSelected && {
                  backgroundColor: selectedBg,
                  borderColor: selectedBg,
                },
                disabled && styles.chipDisabled,
                pressed && !disabled && styles.pressed,
              ]}
              onPress={() => {
                if (!disabled && type !== selected) onSelect(type);
              }}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, disabled }}
              accessibilityLabel={PROFILE_TYPE_LABELS[type]}
              accessibilityHint={PROFILE_TYPE_HINTS[type]}
            >
              <Text
                style={[
                  styles.chipLabel,
                  isSelected && styles.chipLabelSelected,
                ]}
              >
                {PROFILE_TYPE_LABELS[type]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {showHint ? (
        <Text style={styles.hint} accessibilityLiveRegion="polite">
          {PROFILE_TYPE_HINTS[selected]}
        </Text>
      ) : null}
    </View>
  );
}

type ProfileFilter = ProfileType | 'ALL';

type CareRecipientSelectorProps = {
  recipients: CareRecipient[];
  activeId: string;
  onSelect: (recipient: CareRecipient) => void;
  disabled?: boolean;
  /** Recently selected ids (most recent first). */
  recentIds?: string[];
};

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Select among foyer proches with search + profile filter (≥48px rows). */
export function CareRecipientSelector({
  recipients,
  activeId,
  onSelect,
  disabled = false,
  recentIds = [],
}: CareRecipientSelectorProps) {
  const [query, setQuery] = useState('');
  const [profileFilter, setProfileFilter] = useState<ProfileFilter>('ALL');

  const filtered = useMemo(() => {
    const needle = normalizeSearch(query);
    return recipients.filter((recipient) => {
      if (profileFilter !== 'ALL' && recipient.profile_type !== profileFilter) {
        return false;
      }
      if (!needle) return true;
      const haystack = normalizeSearch(
        `${recipient.first_name} ${recipient.last_name ?? ''}`,
      );
      return haystack.includes(needle);
    });
  }, [recipients, query, profileFilter]);

  const recentRecipients = useMemo(() => {
    if (recentIds.length === 0 || query.trim() || profileFilter !== 'ALL') {
      return [];
    }
    const byId = new Map(recipients.map((row) => [row.id, row]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((row): row is CareRecipient => Boolean(row))
      .slice(0, 3);
  }, [recentIds, recipients, query, profileFilter]);

  const showSearchTools = recipients.length >= 5;

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Proche accompagné"
      style={styles.recipientList}
    >
      {showSearchTools ? (
        <>
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un proche…"
            placeholderTextColor={AidAmiTheme.colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            editable={!disabled}
            accessibilityLabel="Rechercher un proche par prénom ou nom"
          />
          <View
            style={styles.filterRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Filtrer par type de profil"
          >
            {(
              [
                { id: 'ALL', label: 'Tous' },
                ...PROFILE_TYPES.map((type) => ({
                  id: type,
                  label: PROFILE_TYPE_LABELS[type],
                })),
              ] as { id: ProfileFilter; label: string }[]
            ).map((option) => {
              const selected = profileFilter === option.id;
              return (
                <Pressable
                  key={option.id}
                  style={({ pressed }) => [
                    styles.filterChip,
                    selected && styles.filterChipSelected,
                    disabled && styles.chipDisabled,
                    pressed && !disabled && styles.pressed,
                  ]}
                  onPress={() => {
                    if (!disabled) setProfileFilter(option.id);
                  }}
                  disabled={disabled}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled }}
                  accessibilityLabel={option.label}
                >
                  <Text
                    style={[
                      styles.filterChipLabel,
                      selected && styles.filterChipLabelSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {recentRecipients.length > 0 ? (
        <View style={styles.recentBlock}>
          <Text style={styles.recentTitle}>Récents</Text>
          {recentRecipients.map((recipient) => (
            <RecipientRow
              key={`recent-${recipient.id}`}
              recipient={recipient}
              isSelected={recipient.id === activeId}
              disabled={disabled}
              onSelect={onSelect}
            />
          ))}
        </View>
      ) : null}

      {filtered.length === 0 ? (
        <Text style={styles.emptyFilter}>
          Aucun proche ne correspond à la recherche.
        </Text>
      ) : (
        filtered.map((recipient) => (
          <RecipientRow
            key={recipient.id}
            recipient={recipient}
            isSelected={recipient.id === activeId}
            disabled={disabled}
            onSelect={onSelect}
          />
        ))
      )}
    </View>
  );
}

type RecipientRowProps = {
  recipient: CareRecipient;
  isSelected: boolean;
  disabled: boolean;
  onSelect: (recipient: CareRecipient) => void;
};

function RecipientRow({
  recipient,
  isSelected,
  disabled,
  onSelect,
}: RecipientRowProps) {
  const displayName = careRecipientDisplayName(recipient);
  return (
    <Pressable
      style={({ pressed }) => [
        styles.recipientRow,
        isSelected && styles.recipientRowSelected,
        disabled && styles.chipDisabled,
        pressed && !disabled && styles.pressed,
      ]}
      onPress={() => {
        if (!disabled && !isSelected) onSelect(recipient);
      }}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected, disabled }}
      accessibilityLabel={`${displayName}, profil ${PROFILE_TYPE_LABELS[recipient.profile_type]}`}
    >
      <Avatar name={displayName} id={recipient.id} size={48} />
      <View style={styles.recipientText}>
        <Text style={styles.recipientName}>{displayName}</Text>
        <Text style={styles.recipientMeta}>
          {PROFILE_TYPE_LABELS[recipient.profile_type]}
        </Text>
      </View>
      {isSelected ? (
        <Text style={styles.activeBadge} accessibilityElementsHidden>
          Actif
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    minWidth: 96,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: px(AidAmiTheme.borderRadius.button),
    backgroundColor: AidAmiTheme.colors.chipInactive,
    borderWidth: 2,
    borderColor: AidAmiTheme.colors.chipInactiveBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '600',
    color: AidAmiTheme.colors.textOnPastel,
  },
  chipLabelSelected: {
    color: AidAmiTheme.colors.onAccent,
  },
  hint: {
    marginTop: 10,
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    lineHeight:
      px(AidAmiTheme.typography.sizeCaption) *
      AidAmiTheme.typography.lineHeight,
    color: AidAmiTheme.colors.textMuted,
  },
  recipientList: {
    gap: 8,
  },
  searchInput: {
    backgroundColor: AidAmiTheme.colors.surface,
    borderRadius: px(AidAmiTheme.borderRadius.button),
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    paddingHorizontal: 16,
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    color: AidAmiTheme.colors.textPrimary,
    borderWidth: 1,
    borderColor: AidAmiTheme.colors.border,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: px(AidAmiTheme.touchTarget.minHeight),
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: px(AidAmiTheme.borderRadius.button),
    backgroundColor: AidAmiTheme.colors.surface,
    borderWidth: 1,
    borderColor: AidAmiTheme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipSelected: {
    backgroundColor: AidAmiTheme.colors.accent,
    borderColor: AidAmiTheme.colors.accent,
  },
  filterChipLabel: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    fontWeight: '600',
    color: AidAmiTheme.colors.textPrimary,
  },
  filterChipLabelSelected: {
    color: AidAmiTheme.colors.onAccent,
  },
  recentBlock: {
    gap: 8,
    marginBottom: 4,
  },
  recentTitle: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    fontWeight: '700',
    color: AidAmiTheme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  emptyFilter: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    color: AidAmiTheme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: px(AidAmiTheme.touchTarget.minHeight) + 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: px(AidAmiTheme.borderRadius.card),
    backgroundColor: AidAmiTheme.colors.chipInactive,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  recipientRowSelected: {
    borderColor: AidAmiTheme.colors.accent,
    backgroundColor: AidAmiTheme.colors.surface,
  },
  recipientText: {
    flex: 1,
    gap: 2,
  },
  recipientName: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeBody),
    fontWeight: '700',
    color: AidAmiTheme.colors.primary,
  },
  recipientMeta: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    color: AidAmiTheme.colors.textMuted,
  },
  activeBadge: {
    fontFamily: AidAmiTheme.typography.fontFamily,
    fontSize: px(AidAmiTheme.typography.sizeCaption),
    fontWeight: '700',
    color: AidAmiTheme.colors.chipTsa,
  },
  pressed: {
    opacity: 0.85,
  },
});
