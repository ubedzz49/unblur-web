import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addAdminExpertise,
  AdminRole,
  AiNotesDeliveryStatus,
  blockAdminUser,
  cancelGdAsAdmin,
  cancelSeminarAsAdmin,
  ComplaintOutcome,
  ComplaintStatus,
  createAdminUser,
  GatewayRoute,
  getAdminAiNotes,
  getAdminComplaints,
  getAdminComplaintRecording,
  getAdminDoubts,
  getAdminGds,
  getAdminLogLevels,
  getAdminPayouts,
  getAdminResolverLeaderboard,
  getAdminRevenueFacts,
  getAdminSeminars,
  getAdminUsers,
  getAdminUsersList,
  getAuditLog,
  getExpertiseOptions,
  getGatewayRoutes,
  importAdminExpertise,
  refundBookingAsAdmin,
  removeAdminExpertise,
  resolveAdminComplaint,
  retryAdminAiNotes,
  revokeAdminUser,
  sendAdminNotification,
  setAdminLogLevel,
  unblockAdminUser,
  updateGatewayRoutes,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const ADMIN_USERS_KEY = ["admin", "users"];
const ADMIN_COMPLAINTS_KEY = ["admin", "complaints"];
const ADMIN_AI_NOTES_KEY = ["admin", "ai-notes"];
const ADMIN_SEMINARS_KEY = ["admin", "seminars"];
const ADMIN_GDS_KEY = ["admin", "gds"];

export function useAdminSeminars() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ADMIN_SEMINARS_KEY,
    queryFn: () => getAdminSeminars(token!),
    enabled: token !== null,
  });
}

export function useCancelSeminarAsAdmin() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => cancelSeminarAsAdmin(token!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_SEMINARS_KEY }),
  });
}

export function useAdminGds() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ADMIN_GDS_KEY,
    queryFn: () => getAdminGds(token!),
    enabled: token !== null,
  });
}

export function useCancelGdAsAdmin() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => cancelGdAsAdmin(token!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_GDS_KEY }),
  });
}

export function useAdminUsers() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ADMIN_USERS_KEY,
    queryFn: () => getAdminUsers(token!),
    enabled: token !== null,
  });
}

export function useBlockAdminUser() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => blockAdminUser(token!, email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEY }),
  });
}

export function useUnblockAdminUser() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => unblockAdminUser(token!, email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEY }),
  });
}

export function useAdminComplaints(status?: ComplaintStatus) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...ADMIN_COMPLAINTS_KEY, status],
    queryFn: () => getAdminComplaints(token!, status),
    enabled: token !== null,
  });
}

export function useResolveAdminComplaint() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ complaintId, outcome }: { complaintId: string; outcome: ComplaintOutcome }) =>
      resolveAdminComplaint(token!, complaintId, outcome),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_COMPLAINTS_KEY }),
  });
}

export function useAdminComplaintRecording() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: (complaintId: string) => getAdminComplaintRecording(token!, complaintId),
  });
}

export function useRefundBookingAsAdmin() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: (bookingId: string) => refundBookingAsAdmin(token!, bookingId),
  });
}

export function useSendAdminNotification() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: ({ userId, title, body }: { userId: string; title: string; body?: string }) =>
      sendAdminNotification(token!, userId, title, body),
  });
}

// reuses the public (already-existing) expertise-options list -- the admin dashboard just needs
// to show what topics exist today, no separate admin-only listing endpoint was built for that
export function useAdminExpertiseOptions() {
  return useQuery({
    queryKey: ["expertise-options"],
    queryFn: () => getExpertiseOptions(),
  });
}

export function useAddAdminExpertise() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ subjectName, levelName }: { subjectName: string; levelName?: string }) =>
      addAdminExpertise(token!, subjectName, levelName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expertise-options"] }),
  });
}

export function useImportAdminExpertise() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (nodes: { subjectName: string; levelName?: string }[]) => importAdminExpertise(token!, nodes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expertise-options"] }),
  });
}

export function useAdminAiNotes(status?: AiNotesDeliveryStatus) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...ADMIN_AI_NOTES_KEY, status],
    queryFn: () => getAdminAiNotes(token!, status),
    enabled: token !== null,
  });
}

export function useRetryAdminAiNotes() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => retryAdminAiNotes(token!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_AI_NOTES_KEY }),
  });
}

export function useRemoveAdminExpertise() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expertiseLevelId: string) => removeAdminExpertise(token!, expertiseLevelId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expertise-options"] }),
  });
}

const ADMIN_USERS_LIST_KEY = ["admin", "admin-users"];
const AUDIT_LOG_KEY = ["admin", "audit-log"];
const GATEWAY_ROUTES_KEY = ["admin", "gateway-routes"];

export function useAdminUsersList() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ADMIN_USERS_LIST_KEY,
    queryFn: () => getAdminUsersList(token!),
    enabled: token !== null,
  });
}

export function useCreateAdminUser() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { username: string; password: string; role: AdminRole }) =>
      createAdminUser(token!, input.username, input.password, input.role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_LIST_KEY }),
  });
}

export function useRevokeAdminUser() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => revokeAdminUser(token!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_LIST_KEY }),
  });
}

export function useAuditLog() {
  const { token } = useAuth();
  return useQuery({
    queryKey: AUDIT_LOG_KEY,
    queryFn: () => getAuditLog(token!),
    enabled: token !== null,
  });
}

export function useGatewayRoutes() {
  const { token } = useAuth();
  return useQuery({
    queryKey: GATEWAY_ROUTES_KEY,
    queryFn: () => getGatewayRoutes(token!),
    enabled: token !== null,
  });
}

export function useUpdateGatewayRoutes() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (routes: GatewayRoute[]) => updateGatewayRoutes(token!, routes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GATEWAY_ROUTES_KEY }),
  });
}

const ADMIN_REVENUE_KEY = ["admin", "revenue"];
const ADMIN_PAYOUTS_KEY = ["admin", "payouts"];
const ADMIN_DOUBTS_KEY = ["admin", "doubts"];
const ADMIN_LEADERBOARD_KEY = ["admin", "resolver-leaderboard"];
const ADMIN_LOG_LEVELS_KEY = ["admin", "log-levels"];

export function useAdminRevenueFacts(from: string, to: string) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...ADMIN_REVENUE_KEY, "facts", from, to],
    queryFn: () => getAdminRevenueFacts(token!, from, to),
    enabled: token !== null && Boolean(from) && Boolean(to),
    // moving between ranges keeps the last answer on screen until the new one arrives
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
}

export function useAdminPayouts(status?: string) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...ADMIN_PAYOUTS_KEY, status],
    queryFn: () => getAdminPayouts(token!, status),
    enabled: token !== null,
  });
}

export function useAdminDoubts(status?: string) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...ADMIN_DOUBTS_KEY, status],
    queryFn: () => getAdminDoubts(token!, status),
    enabled: token !== null,
  });
}

export function useAdminResolverLeaderboard(limit = 20) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...ADMIN_LEADERBOARD_KEY, limit],
    queryFn: () => getAdminResolverLeaderboard(token!, limit),
    enabled: token !== null,
  });
}

export function useAdminLogLevels() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ADMIN_LOG_LEVELS_KEY,
    queryFn: () => getAdminLogLevels(token!),
    enabled: token !== null,
  });
}

export function useSetAdminLogLevel() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ service, level }: { service: string; level: string }) => setAdminLogLevel(token!, service, level),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_LOG_LEVELS_KEY }),
  });
}
