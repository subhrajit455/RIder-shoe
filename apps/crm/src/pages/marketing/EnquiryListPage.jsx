import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Skeleton,
  useToast,
} from '@younora/shared-ui';
import { marketingService } from '../../services/marketing.service';
import {
  Mail,
  Search,
  RefreshCw,
  Phone,
  Calendar,
  Send,
  MessageSquare,
  CheckCircle2,
  Clock,
  Reply,
} from 'lucide-react';

// Helper to safely extract string reply text from string or { text, repliedAt, repliedBy } object
function getReplyText(reply) {
  if (!reply) return '';
  if (typeof reply === 'string') return reply.trim();
  if (typeof reply === 'object' && typeof reply.text === 'string') {
    return reply.text.trim();
  }
  return '';
}

export function EnquiryListPage() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Reply Modal
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['adminEnquiries', { page, search, statusFilter }],
    queryFn: () =>
      marketingService.listEnquiries({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      }),
    refetchInterval: 30000,
  });

  const enquiries = Array.isArray(data?.data)
    ? data.data
    : Array.isArray(data?.data?.enquiries)
    ? data.data.enquiries
    : Array.isArray(data)
    ? data
    : [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: enquiries.length };

  const replyMutation = useMutation({
    mutationFn: ({ id, text }) => marketingService.replyToEnquiry(id, { text }),
    onSuccess: () => {
      addToast({
        title: 'Reply Dispatched',
        description: 'Customer inquiry response recorded and dispatched.',
        variant: 'success',
      });
      setSelectedEnquiry(null);
      setReplyText('');
      queryClient.invalidateQueries(['adminEnquiries']);
    },
    onError: (err) => {
      addToast({
        title: 'Reply Failed',
        description: err?.response?.data?.message || err?.message || 'Could not send reply.',
        variant: 'destructive',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => marketingService.updateEnquiryStatus(id, { status }),
    onSuccess: () => {
      addToast({
        title: 'Status Updated',
        description: 'Enquiry status updated.',
        variant: 'success',
      });
      queryClient.invalidateQueries(['adminEnquiries']);
    },
    onError: (err) => {
      addToast({
        title: 'Update Failed',
        description: err?.response?.data?.message || err?.message || 'Could not update status.',
        variant: 'destructive',
      });
    },
  });

  const handleOpenReply = (enq) => {
    setSelectedEnquiry(enq);
    setReplyText(getReplyText(enq?.reply));
  };

  const handleSendReply = (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedEnquiry) return;
    replyMutation.mutate({ id: selectedEnquiry._id, text: replyText.trim() });
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl   font-bold tracking-tight text-foreground flex items-center gap-2">
            <Mail className="w-6 h-6 text-ynr-gold-500" />
            Customer Concierge & Enquiries Desk
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review patron couture inquiries, bridal customization requests, and dispatch staff responses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/60 rounded-lg p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search enquiries by customer name, email, phone, or subject..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 w-full"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-44"
          >
            <option value="">All Statuses</option>
            <option value="NEW">New Inquiries</option>
            <option value="REPLIED">Replied</option>
            <option value="CLOSED">Closed</option>
          </Select>
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="bg-card border border-border/60 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <tr>
                <th className="py-3.5 px-4">Patron</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Subject & Message</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4">Submitted</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-32" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-40" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-64" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-16 mx-auto" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-24" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-8 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : enquiries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Mail className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="font-medium text-foreground">No customer enquiries found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Try adjusting your search criteria.' : 'Customer messages will appear here.'}
                    </p>
                  </td>
                </tr>
              ) : (
                enquiries.map((enq) => (
                  <tr key={enq._id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-foreground">
                      {enq.name || 'Anonymous Client'}
                    </td>

                    <td className="py-3.5 px-4 text-xs space-y-0.5">
                      <div className="flex items-center gap-1.5 text-foreground">
                        <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                        <span>{enq.email || '—'}</span>
                      </div>
                      {enq.phone && (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                          <span>{enq.phone}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 max-w-md">
                      <div className="font-semibold text-xs text-foreground truncate">
                        {enq.subject || 'Couture Consultation'}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                        {enq.message}
                      </p>
                      {Boolean(getReplyText(enq.reply)) && (
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                          <Reply className="w-3 h-3" /> Staff Replied
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        variant={
                          enq.status === 'NEW'
                            ? 'warning'
                            : enq.status === 'REPLIED'
                              ? 'success'
                              : 'outline'
                        }
                        className="text-[11px]"
                      >
                        {enq.status}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-muted-foreground">
                      {new Date(enq.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenReply(enq)}
                          className="text-xs h-7 flex items-center gap-1"
                        >
                          <Reply className="w-3 h-3" />
                          {getReplyText(enq.reply) ? 'View' : 'Reply'}
                        </Button>

                        {enq.status !== 'CLOSED' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              statusMutation.mutate({ id: enq._id, status: 'CLOSED' })
                            }
                            className="text-xs h-7 text-muted-foreground hover:text-foreground"
                          >
                            Close
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border/40 text-xs text-muted-foreground">
            <span>
              Showing Page {meta.page} of {meta.totalPages} ({meta.total} enquiries)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page >= meta.totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Reply Modal */}
      {selectedEnquiry && (
        <Modal
          isOpen={Boolean(selectedEnquiry)}
          onClose={() => setSelectedEnquiry(null)}
          title={`Enquiry from ${selectedEnquiry.name}`}
        >
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-md space-y-1 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Subject:</span>
                <span className="font-semibold text-foreground">{selectedEnquiry.subject}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>From:</span>
                <span className="text-foreground">{selectedEnquiry.email} ({selectedEnquiry.phone || 'No phone'})</span>
              </div>
              <div className="pt-2 border-t border-border/30 text-foreground whitespace-pre-wrap">
                "{selectedEnquiry.message}"
              </div>
            </div>

            {Boolean(getReplyText(selectedEnquiry.reply)) && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-md text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 block">
                    Previous Staff Response:
                  </span>
                  {selectedEnquiry.reply?.repliedAt && (
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {new Date(selectedEnquiry.reply.repliedAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
                <p className="text-foreground whitespace-pre-wrap">{getReplyText(selectedEnquiry.reply)}</p>
              </div>
            )}

            <form onSubmit={handleSendReply} className="space-y-3">
              <label className="text-xs font-semibold text-foreground block">
                Official Atelier Reply
              </label>
              <textarea
                rows={4}
                placeholder="Write your response to the patron..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                required
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setSelectedEnquiry(null)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  type="submit"
                  disabled={replyMutation.isPending || !replyText.trim()}
                  className="flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {replyMutation.isPending ? 'Sending...' : 'Send Reply'}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default EnquiryListPage;

