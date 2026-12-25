import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Linking,
  Share,
} from 'react-native';
import { toast, confirm } from '../context/FeedbackContext';
import {
  X,
  Users,
  Mail,
  Phone,
  MapPin,
  FileText,
  Building,
  Trash,
  Pencil,
  Plus,
  ChevronRight,
  Share2,
  FileSpreadsheet,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { formatCurrency } from '@accountiva/shared';
import { useDeleteCustomer, useInvoices, useEstimates } from '@accountiva/api';
import { fonts } from '../theme/typography';

interface CustomerDetailModalProps {
  visible: boolean;
  customer: any | null;
  onClose: () => void;
  onRefresh?: () => void;
  onEdit?: (customer: any) => void;
  onCreateInvoice?: (customerName: string) => void;
  onViewInvoice?: (invoice: any) => void;
}

import {
  formatAddress,
  extractCustomerId,
  matchesCustomer,
} from '../utils/customerUtils';

export { formatAddress, extractCustomerId, matchesCustomer };

export function CustomerDetailModal({
  visible,
  customer,
  onClose,
  onRefresh,
  onEdit,
  onCreateInvoice,
  onViewInvoice,
}: CustomerDetailModalProps) {
  const { colors } = useTheme();
  const { currentOrg } = useAuth();
  const currency = currentOrg?.currency || 'INR';
  const [activeTab, setActiveTab] = useState<'overview' | 'statement'>('overview');
  const deleteCustomerMutation = useDeleteCustomer();
  const { data: apiInvoices } = useInvoices(undefined, { enabled: visible });
  const { data: apiEstimates } = useEstimates(undefined, { enabled: visible });

  const safeName = typeof customer?.name === 'string' ? customer.name : String(customer?.name || 'Unnamed Customer');
  const safeCompany = typeof customer?.company === 'string' ? customer.company : '';
  const safeEmail = typeof customer?.email === 'string' ? customer.email : '';
  const safePhone = typeof customer?.phone === 'string' ? customer.phone : '';
  const safeStatus = typeof customer?.status === 'string' ? customer.status : 'Active';
  const safeGst = typeof customer?.gstNumber === 'string' ? customer.gstNumber : String(customer?.gstNumber || customer?.gstin || '');
  const safePan = typeof customer?.pan === 'string' ? customer.pan : String(customer?.pan || '');
  const safeGstTreatment = typeof customer?.gstTreatment === 'string' ? customer.gstTreatment : '';
  const safeBillingAddress = formatAddress(customer?.billingAddress || customer?.address);
  const outstanding = Number(customer?.outstanding) || 0;

  // Filter invoices for this customer (Unconditionally called on every render to obey Rules of Hooks)
  const customerInvoices = useMemo(() => {
    if (!customer) return [];

    const rawList: any[] = Array.isArray(apiInvoices)
      ? apiInvoices
      : Array.isArray(apiInvoices?.data)
      ? apiInvoices.data
      : [];

    const custName = safeName;
    const custId = customer.id ? String(customer.id) : '';

    return rawList
      .filter((inv) => matchesCustomer(inv, custId, custName))
      .map((inv) => ({
        id: String(inv.id || Math.random()),
        number: String(inv.number || inv.invoiceNumber || inv.invoice_number || 'INV-000'),
        date: String(inv.date || inv.issueDate || inv.issue_date || 'Recent'),
        dueDate: inv.dueDate || inv.due_date,
        amount: Number(inv.amount) || Number(inv.total) || 0,
        status: String(inv.status || 'Draft').toUpperCase(),
        customer:
          typeof inv.customer === 'string'
            ? inv.customer
            : typeof inv.customer?.name === 'string'
            ? inv.customer.name
            : typeof inv.customerName === 'string'
            ? inv.customerName
            : typeof inv.customers?.name === 'string'
            ? inv.customers.name
            : safeName,
        raw: inv,
      }));
  }, [apiInvoices, customer, safeName]);

  const statements = useMemo(() => {
    if (!customer) return [];
    const invoiceList = customerInvoices.map((inv) => ({
      id: inv.id,
      date: inv.date,
      type: 'Invoice',
      reference: inv.number,
      amount: inv.amount,
      status: inv.status,
      raw: inv.raw,
    }));

    const rawEstimates: any[] = Array.isArray(apiEstimates)
      ? apiEstimates
      : Array.isArray(apiEstimates?.data)
      ? apiEstimates.data
      : [];

    const custName = safeName;
    const custId = customer.id ? String(customer.id) : '';

    const estimateList = rawEstimates
      .filter((est) => matchesCustomer(est, custId, custName))
      .map((est) => ({
        id: String(est.id || Math.random()),
        date: String(est.date || est.issueDate || 'Recent'),
        type: 'Estimate',
        reference: String(est.estimateNumber || est.number || 'EST-000'),
        amount: Number(est.amount || est.total || 0),
        status: String(est.status || 'Draft').toUpperCase(),
        raw: est,
      }));

    return [...invoiceList, ...estimateList].sort((a, b) => {
      const timeA = new Date(a.date).getTime();
      const timeB = new Date(b.date).getTime();
      const valA = isNaN(timeA) ? 0 : timeA;
      const valB = isNaN(timeB) ? 0 : timeB;
      return valB - valA;
    });
  }, [customer, customerInvoices, apiEstimates, safeName]);

  const customFieldsEntries = useMemo(() => {
    const cf = customer?.customFields || customer?.custom_fields;
    if (!cf) return [];
    if (Array.isArray(cf)) {
      return cf
        .map((item: any, i: number) => ({
          key: String(item?.name || item?.field_name || item?.fieldName || item?.key || `Field ${i + 1}`),
          value: typeof item?.value === 'object' && item?.value !== null
            ? JSON.stringify(item.value)
            : String(item?.value ?? item?.field_value ?? item?.val ?? ''),
        }))
        .filter((f) => f.key && f.value);
    }
    if (typeof cf === 'object') {
      return Object.entries(cf).map(([k, v]) => ({
        key: String(k),
        value: typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''),
      }));
    }
    return [];
  }, [customer?.customFields, customer?.custom_fields]);

  const totalBilled = useMemo(() => {
    return customerInvoices.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  }, [customerInvoices]);

  const totalPaid = useMemo(() => {
    return customerInvoices
      .filter((inv) => inv.status === 'PAID')
      .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  }, [customerInvoices]);

  if (!visible || !customer) return null;

  const handleShareStatement = async () => {
    try {
      const lines = [
        `ACCOUNT STATEMENT: ${safeName}`,
        safeCompany ? `Company: ${safeCompany}` : '',
        `Generated: ${new Date().toLocaleDateString()}`,
        `----------------------------------------`,
        `Total Invoiced: ${formatCurrency(totalBilled, currency)}`,
        `Total Received: ${formatCurrency(totalPaid, currency)}`,
        `Net Outstanding: ${formatCurrency(outstanding, currency)}`,
        `Total Transactions: ${statements.length}`,
        `----------------------------------------`,
        `Transactions:`,
        ...statements.map(
          (s) =>
            `• ${s.date} | ${s.type} ${s.reference} | ${formatCurrency(s.amount, currency)} [${s.status}]`
        ),
      ].filter(Boolean);

      await Share.share({
        message: lines.join('\n'),
        title: `Statement - ${safeName}`,
      });
    } catch (err: any) {
      console.log('Error sharing statement:', err.message);
    }
  };

  const handleCall = () => {
    if (safePhone) {
      const sanitized = safePhone.replace(/[^\d+]/g, '');
      if (sanitized) {
        Linking.openURL(`tel:${sanitized}`).catch(() => {
          toast.error('Call Failed', 'Unable to initiate phone call on this device.');
        });
      }
    }
  };

  const handleEmail = () => {
    if (safeEmail) {
      Linking.openURL(`mailto:${encodeURIComponent(safeEmail.trim())}`).catch(() => {
        toast.error('Email Failed', 'Unable to open mail client on this device.');
      });
    }
  };

  const handleCreateInvoice = () => {
    onClose();
    if (onCreateInvoice) {
      onCreateInvoice(safeName);
    }
  };

  const handleDelete = () => {
    confirm({
      title: 'Delete Customer',
      message: `Are you sure you want to delete ${safeName}? This will remove them from your customer list.`,
      confirmText: 'Delete',
      destructive: true,
      icon: 'trash',
      onConfirm: async () => {
        try {
          await deleteCustomerMutation.mutateAsync(customer.id);
          toast.success('Customer Deleted', `${safeName} has been removed.`);
          if (onRefresh) onRefresh();
          onClose();
        } catch (err: any) {
          toast.error('Error', err?.message || 'Failed to delete customer');
        }
      },
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.foreground }]}>Customer Details</Text>
            <View style={styles.headerRight}>
              {onEdit && (
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onEdit(customer);
                  }}
                  style={styles.iconBtn}
                  activeOpacity={0.7}
                >
                  <Pencil size={18} color={colors.foreground} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleShareStatement}
                style={styles.iconBtn}
                activeOpacity={0.7}
                accessibilityLabel="Share Statement"
              >
                <Share2 size={18} color={colors.foreground} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} style={styles.iconBtn} activeOpacity={0.7}>
                <Trash size={18} color={colors.destructive} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
                <X size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {/* Hero Profile Card */}
            <Card style={styles.profileCard}>
              <View style={styles.profileRow}>
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                >
                  <Users size={24} color={colors.foreground} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.customerName, { color: colors.foreground }]}>
                    {safeName}
                  </Text>
                  {safeCompany ? (
                    <Text style={[styles.companyName, { color: colors.mutedForeground }]}>
                      {safeCompany}
                    </Text>
                  ) : null}
                  <View style={{ marginTop: 6, alignSelf: 'flex-start' }}>
                    <Badge variant={safeStatus === 'Active' || safeStatus === 'GST Registered' ? 'success' : 'secondary'}>
                      {safeStatus}
                    </Badge>
                  </View>
                </View>
              </View>

              {/* Quick Actions */}
              <View style={styles.actionRow}>
                {safePhone ? (
                  <TouchableOpacity
                    style={[styles.quickActionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                    onPress={handleCall}
                    activeOpacity={0.7}
                  >
                    <Phone size={15} color={colors.foreground} />
                    <Text style={[styles.quickActionText, { color: colors.foreground }]}>Call</Text>
                  </TouchableOpacity>
                ) : null}

                {safeEmail ? (
                  <TouchableOpacity
                    style={[styles.quickActionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                    onPress={handleEmail}
                    activeOpacity={0.7}
                  >
                    <Mail size={15} color={colors.foreground} />
                    <Text style={[styles.quickActionText, { color: colors.foreground }]}>Email</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={[styles.quickActionBtnPrimary, { backgroundColor: colors.primary }]}
                  onPress={handleCreateInvoice}
                  activeOpacity={0.8}
                >
                  <FileText size={15} color={colors.primaryForeground} />
                  <Text style={[styles.quickActionTextPrimary, { color: colors.primaryForeground }]}>
                    + Invoice
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>

            {/* Tab Switcher */}
            <View style={styles.tabSwitcher}>
              <TouchableOpacity
                onPress={() => setActiveTab('overview')}
                style={[
                  styles.tabSwitchBtn,
                  {
                    backgroundColor: activeTab === 'overview' ? colors.primary : colors.surfaceSubtle,
                    borderColor: activeTab === 'overview' ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.tabSwitchText,
                    {
                      color: activeTab === 'overview' ? colors.primaryForeground : colors.foreground,
                      fontWeight: activeTab === 'overview' ? '600' : '500',
                    },
                  ]}
                >
                  Overview
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setActiveTab('statement')}
                style={[
                  styles.tabSwitchBtn,
                  {
                    backgroundColor: activeTab === 'statement' ? colors.primary : colors.surfaceSubtle,
                    borderColor: activeTab === 'statement' ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.tabSwitchText,
                    {
                      color: activeTab === 'statement' ? colors.primaryForeground : colors.foreground,
                      fontWeight: activeTab === 'statement' ? '600' : '500',
                    },
                  ]}
                >
                  Statement ({statements.length})
                </Text>
              </TouchableOpacity>
            </View>

            {activeTab === 'overview' ? (
              <>
            {/* Financial Overview */}
            <Card style={styles.detailCard}>
              <View style={styles.dataRow}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>
                  Outstanding Receivables
                </Text>
                <Text
                  style={[
                    styles.balanceValue,
                    { color: outstanding > 0 ? colors.foreground : colors.mutedForeground },
                  ]}
                >
                  {formatCurrency(outstanding, currency)}
                </Text>
              </View>
            </Card>

            {/* Invoices History Section */}
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                Invoices Issued ({customerInvoices.length})
              </Text>
              <TouchableOpacity onPress={handleCreateInvoice} activeOpacity={0.7}>
                <Text style={[styles.addInvoiceLink, { color: colors.primary }]}>+ New</Text>
              </TouchableOpacity>
            </View>

            {customerInvoices.length === 0 ? (
              <Card style={styles.emptyInvoicesCard}>
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                  No invoices issued to this customer yet.
                </Text>
              </Card>
            ) : (
              <View style={styles.invoicesList}>
                {customerInvoices.map((inv) => {
                  const isPaid = inv.status === 'PAID';
                  const isOverdue = inv.status === 'OVERDUE';
                  const badgeVariant = isPaid ? 'success' : isOverdue ? 'destructive' : 'warning';

                  return (
                    <TouchableOpacity
                      key={inv.id}
                      style={[styles.invoiceItemCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                      onPress={() => {
                        if (onViewInvoice) {
                          onClose();
                          onViewInvoice(inv.raw || inv);
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={styles.invoiceLeft}>
                        <View style={[styles.invIconWrap, { backgroundColor: colors.surfaceSubtle }]}>
                          <FileText size={14} color={colors.foreground} />
                        </View>
                        <View>
                          <Text style={[styles.invNumber, { color: colors.foreground }]}>{inv.number}</Text>
                          <Text style={[styles.invDate, { color: colors.mutedForeground }]}>{inv.date}</Text>
                        </View>
                      </View>

                      <View style={styles.invoiceRight}>
                        <Text style={[styles.invAmount, { color: colors.foreground }]}>
                          {formatCurrency(inv.amount, currency)}
                        </Text>
                        <Badge variant={badgeVariant}>{inv.status}</Badge>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Tax & Legal Info */}
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Tax & Compliance</Text>
            <Card style={styles.detailCard}>
              <View style={styles.dataRow}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>GSTIN</Text>
                <Text style={[styles.dataValue, { color: colors.foreground, fontFamily: fonts.semiBold }]}>
                  {safeGst || 'Unregistered'}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.dataRow}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>PAN</Text>
                <Text style={[styles.dataValue, { color: colors.foreground }]}>
                  {safePan || 'N/A'}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.dataRow}>
                <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>GST Treatment</Text>
                <Text style={[styles.dataValue, { color: colors.foreground }]}>
                  {safeGstTreatment || 'Consumer / B2C'}
                </Text>
              </View>
            </Card>

            {/* Address */}
            {safeBillingAddress ? (
              <>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                  Billing Address
                </Text>
                <Card style={styles.detailCard}>
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                    <MapPin size={16} color={colors.mutedForeground} style={{ marginTop: 2 }} />
                    <Text style={[styles.addressText, { color: colors.foreground }]}>
                      {safeBillingAddress}
                    </Text>
                  </View>
                </Card>
              </>
            ) : null}

            {/* Custom Fields */}
            {customFieldsEntries.length > 0 ? (
              <>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                  Custom Fields
                </Text>
                <Card style={styles.detailCard}>
                  {customFieldsEntries.map(({ key, value }, idx) => (
                    <View key={`${key}-${idx}`}>
                      <View style={styles.dataRow}>
                        <Text style={[styles.dataLabel, { color: colors.mutedForeground }]}>{key}</Text>
                        <Text style={[styles.dataValue, { color: colors.foreground }]}>{value}</Text>
                      </View>
                      {idx < customFieldsEntries.length - 1 ? (
                        <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      ) : null}
                    </View>
                  ))}
                </Card>
              </>
            ) : null}
              </>
            ) : (
              /* Statement View */
              <View style={{ gap: 14 }}>
                {/* Statement KPI Grid */}
                <View style={styles.statementGrid}>
                  <View style={[styles.statementBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                    <Text style={[styles.statementBoxLabel, { color: colors.mutedForeground }]}>Total Billed</Text>
                    <Text style={[styles.statementBoxValue, { color: colors.foreground }]}>
                      {formatCurrency(totalBilled, currency)}
                    </Text>
                  </View>

                  <View style={[styles.statementBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                    <Text style={[styles.statementBoxLabel, { color: colors.mutedForeground }]}>Received</Text>
                    <Text style={[styles.statementBoxValue, { color: colors.success }]}>
                      {formatCurrency(totalPaid, currency)}
                    </Text>
                  </View>

                  <View style={[styles.statementBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                    <Text style={[styles.statementBoxLabel, { color: colors.mutedForeground }]}>Outstanding</Text>
                    <Text style={[styles.statementBoxValue, { color: outstanding > 0 ? colors.destructive : colors.foreground }]}>
                      {formatCurrency(outstanding, currency)}
                    </Text>
                  </View>
                </View>

                {/* Share Statement Action */}
                <TouchableOpacity
                  onPress={handleShareStatement}
                  style={[styles.shareStatementBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                  activeOpacity={0.7}
                >
                  <Share2 size={16} color={colors.foreground} />
                  <Text style={[styles.shareStatementText, { color: colors.foreground }]}>
                    Export / Share Account Statement
                  </Text>
                </TouchableOpacity>

                {/* Statement Ledger List */}
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
                  Transaction Ledger ({statements.length})
                </Text>

                {statements.length === 0 ? (
                  <Card style={styles.emptyInvoicesCard}>
                    <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                      No transaction records for this customer.
                    </Text>
                  </Card>
                ) : (
                  <Card style={{ padding: 12, gap: 10 }}>
                    {statements.map((tx, idx) => (
                      <View key={tx.id || idx}>
                        <View style={styles.statementRow}>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                              <Badge variant={tx.type === 'Invoice' ? 'default' : 'secondary'}>{tx.type}</Badge>
                              <Text style={[styles.invNumber, { color: colors.foreground }]}>{tx.reference}</Text>
                            </View>
                            <Text style={[styles.invDate, { color: colors.mutedForeground }]}>{tx.date}</Text>
                          </View>

                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[styles.invAmount, { color: colors.foreground }]}>
                              {formatCurrency(tx.amount, currency)}
                            </Text>
                            <Badge variant={tx.status === 'PAID' ? 'success' : tx.status === 'OVERDUE' ? 'destructive' : 'warning'}>
                              {tx.status}
                            </Badge>
                          </View>
                        </View>
                        {idx < statements.length - 1 ? (
                          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 8 }]} />
                        ) : null}
                      </View>
                    ))}
                  </Card>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    padding: 4,
  },
  closeBtn: {
    padding: 4,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 36,
  },
  profileCard: {
    padding: 16,
    gap: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerName: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
  },
  companyName: {
    fontSize: 12,
    fontFamily: fonts.regular,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickActionText: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
  quickActionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: 8,
  },
  quickActionTextPrimary: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
  addInvoiceLink: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
  },
  emptyInvoicesCard: {
    padding: 14,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    fontFamily: fonts.regular,
  },
  invoicesList: {
    gap: 8,
  },
  invoiceItemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  invoiceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  invIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invNumber: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
    fontVariant: ['tabular-nums'],
  },
  invDate: {
    fontSize: 11,
    fontFamily: fonts.regular,
    marginTop: 1,
  },
  invoiceRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  invAmount: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
    fontVariant: ['tabular-nums'],
  },
  detailCard: {
    padding: 14,
    gap: 8,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  dataLabel: {
    fontSize: 12,
    fontFamily: fonts.regular,
  },
  dataValue: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
  balanceValue: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  addressText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    fontFamily: fonts.regular,
  },
  tabSwitcher: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4,
  },
  tabSwitchBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSwitchText: {
    fontSize: 12,
    fontFamily: fonts.medium,
  },
  statementGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statementBox: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  statementBoxLabel: {
    fontSize: 11,
    fontFamily: fonts.regular,
    marginBottom: 4,
  },
  statementBoxValue: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: fonts.semiBold,
    fontVariant: ['tabular-nums'],
  },
  shareStatementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  shareStatementText: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
  statementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
