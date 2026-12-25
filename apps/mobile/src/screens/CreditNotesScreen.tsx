import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { Search, Plus, FileMinus } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { StatusDot, getStatusTone } from '../components/ui/StatusDot';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonList } from '../components/ui/Skeleton';
import { formatCurrency } from '@accountiva/shared';
import { useCreditNotes } from '@accountiva/api';
import { ScreenType } from '../components/BottomNav';
import { fonts } from '../theme/typography';
import { CreditNoteDetailModal } from '../components/CreditNoteDetailModal';
import { CreateCreditNoteModal } from '../components/CreateCreditNoteModal';
import { useAuth } from '../context/AuthContext';

interface CreditNotesScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

interface CreditNoteRecord {
  id: string;
  customer: string;
  number: string;
  date: string;
  amount: number;
  remainingAmount: number;
  customerId?: string;
  reason?: string;
  status: string;
  variant: 'default' | 'warning' | 'success' | 'destructive' | 'outline';
  [key: string]: any;
}

export function CreditNotesScreen({ onNavigate }: CreditNotesScreenProps) {
  const { colors } = useTheme();
  const { currentOrg } = useAuth();
  const currentOrgId = currentOrg?.id;
  const currency = currentOrg?.currency || 'INR';
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'draft' | 'open' | 'closed' | 'void'>('all');
  const [selectedNote, setSelectedNote] = useState<CreditNoteRecord | null>(null);
  const [editingNote, setEditingNote] = useState<any | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Reset screen-level selections and modals when switching workspace
  React.useEffect(() => {
    setSelectedNote(null);
    setEditingNote(null);
    setIsCreateModalOpen(false);
    setSearch('');
    setFilter('all');
  }, [currentOrgId]);

  const { data: apiNotes, isLoading, refetch, isRefetching } = useCreditNotes({
    search: search || undefined,
    status: filter === 'all'
      ? undefined
      : `${filter.charAt(0).toUpperCase()}${filter.slice(1)}`,
  });

  const getStatusVariant = (status: string): CreditNoteRecord['variant'] => {
    switch (status.toLowerCase()) {
      case 'closed':
      case 'applied':
      case 'refunded':
        return 'success';
      case 'open':
        return 'warning';
      case 'void':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const rawList: any[] = Array.isArray(apiNotes)
    ? apiNotes
    : Array.isArray(apiNotes?.data)
    ? apiNotes.data
    : [];

  const notes: CreditNoteRecord[] = rawList.map((item: any) => ({
    ...item,
    id: item.id,
    customer:
      typeof item.customer === 'string'
        ? item.customer
        : item.customer?.name || item.customerName || item.customers?.name || 'Customer',
    number: item.creditNoteNumber || item.number || 'CN-000',
    date: item.date || item.createdAt || 'Recent',
    amount: Number(item.amount) || 0,
    remainingAmount: Number(item.remainingAmount ?? item.amount) || 0,
    reason: item.notes || item.reason,
    status: item.status || 'Draft',
    variant: getStatusVariant(item.status || 'Draft'),
  }));

  const filteredNotes = useMemo(() => {
    const q = search.toLowerCase();
    return notes.filter((cn) => {
      const matchesSearch =
        cn.customer.toLowerCase().includes(q) ||
        cn.number.toLowerCase().includes(q);
      const matchesFilter = filter === 'all' || cn.status.toLowerCase() === filter;
      return matchesSearch && matchesFilter;
    });
  }, [notes, search, filter]);

  const renderCreditNoteItem = useCallback(
    ({ item: cn }: { item: CreditNoteRecord }) => (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => setSelectedNote(cn)}
        activeOpacity={0.7}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.noteAvatarRow}>
            <View style={[styles.noteAvatar, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
              <FileMinus size={16} color={colors.foreground} />
            </View>
            <View>
              <Text style={[styles.customerName, { color: colors.foreground }]}>{cn.customer}</Text>
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                {cn.number} • {cn.date}
              </Text>
            </View>
          </View>
          <StatusDot label={cn.status} tone={getStatusTone(cn.status)} />
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.cardBottomRow}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Credit Amount</Text>
          <Text style={[styles.amount, { color: colors.foreground }]}>
            {formatCurrency(cn.amount, currency)}
          </Text>
        </View>
      </TouchableOpacity>
    ),
    [colors, currency],
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Credit Notes</Text>
        <TouchableOpacity
          onPress={() => setIsCreateModalOpen(true)}
          style={[styles.newBtn, { backgroundColor: colors.primary }]}
          activeOpacity={0.8}
        >
          <Plus size={16} color={colors.primaryForeground} strokeWidth={2.5} />
          <Text style={[styles.newBtnText, { color: colors.primaryForeground }]}>New</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Search credit notes, clients..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: colors.foreground }]}
          />
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {(['all', 'draft', 'open', 'closed', 'void'] as const).map((key) => {
            const isSelected = filter === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setFilter(key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: isSelected ? colors.primaryForeground : colors.foreground,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Credit Notes List */}
      <FlatList
        data={isLoading && !isRefetching ? [] : filteredNotes}
        keyExtractor={(cn) => cn.id}
        renderItem={renderCreditNoteItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          isLoading && !isRefetching ? (
            <SkeletonList count={5} />
          ) : (
            <EmptyState
              icon={FileMinus}
              title={search || filter !== 'all' ? 'No credit notes found' : 'No credit notes yet'}
              description={
                search || filter !== 'all'
                  ? 'Try adjusting your search query or status filter.'
                  : 'Issue customer credit notes to adjust invoice balances or record sales returns.'
              }
              actionLabel={search || filter !== 'all' ? 'Reset filters' : 'Create Credit Note'}
              actionIcon={search || filter !== 'all' ? undefined : Plus}
              onAction={() => {
                if (search || filter !== 'all') {
                  setSearch('');
                  setFilter('all');
                } else {
                  setIsCreateModalOpen(true);
                }
              }}
            />
          )
        }
      />

      {/* Credit Note Detail Modal */}
      <CreditNoteDetailModal
        visible={Boolean(selectedNote)}
        creditNote={selectedNote}
        onClose={() => setSelectedNote(null)}
        onRefresh={async () => {
          await refetch();
        }}
        onEdit={(note) => {
          setSelectedNote(null);
          setEditingNote(note);
        }}
      />

      {/* Create Credit Note Modal */}
      <CreateCreditNoteModal
        visible={isCreateModalOpen || Boolean(editingNote)}
        initialCreditNote={editingNote}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingNote(null);
        }}
        onSuccess={() => {
          refetch();
          setEditingNote(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: fonts.display,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  newBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  filterWrapper: {
    paddingVertical: 10,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  noteAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  noteAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerName: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: fonts.display,
    marginBottom: 2,
  },
  metaText: {
    fontSize: 11,
    fontFamily: fonts.regular,
  },
  divider: {
    height: 1,
    marginVertical: 10,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
  },
});
