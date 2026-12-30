import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { AlertNotificationDialog } from '@/components/dashboard/AlertNotificationDialog';

// Alerts raised shortly before the app was opened still pop up.
const LOOKBACK_MS = 5 * 60 * 1000;

/**
 * Pops up new alerts on whichever page is open, only for users the person's data has been
 * shared with. Realtime delivers them at once; the timed refetch covers a dropped or
 * unavailable realtime connection.
 */
export const GlobalAlertPopup = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [since] = useState(() => new Date(Date.now() - LOOKBACK_MS).toISOString());
  const [dismissed, setDismissed] = useState<string[]>([]);
  // The people who have shared their data with this user (Data Sharing page). Being the
  // monitored person, or an admin who can see everyone, does not count.
  const { data: personIds = [] } = useQuery({
    queryKey: ['shared-with-me', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('relative_assignments')
        .select('elderly_person_id')
        .eq('relative_user_id', user!.id);
      if (error) throw error;
      return (data ?? []).map((assignment) => assignment.elderly_person_id);
    },
    enabled: !!user,
    // Picks up access granted or revoked while the app is open.
    refetchInterval: 60 * 1000,
  });
  const enabled = !!user && personIds.length > 0;

  const { data: newAlerts = [], refetch } = useQuery({
    queryKey: ['popup-alerts', user?.id, personIds, since],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alerts')
        .select('*, elderly_persons(full_name)')
        .in('elderly_person_id', personIds)
        .eq('status', 'active')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
    enabled,
    refetchInterval: 15 * 1000,
  });

  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel('global-alert-popup')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, () => {
        refetch();
        queryClient.invalidateQueries({ queryKey: ['alerts'] });
        queryClient.invalidateQueries({ queryKey: ['critical-alert-people'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, refetch, queryClient]);

  // One at a time, critical first.
  const pending = newAlerts.filter((alert) => !dismissed.includes(alert.id));
  const current = pending.find((alert) => alert.severity === 'critical') ?? pending[0] ?? null;

  const handleClose = () => {
    if (current) setDismissed((ids) => [...ids, current.id]);
  };

  const handleAcknowledge = async (alertId: string) => {
    const { error } = await supabase
      .from('alerts')
      .update({
        status: 'acknowledged',
        acknowledged_at: new Date().toISOString(),
        acknowledged_by: user?.id,
      })
      .eq('id', alertId);
    if (error) {
      toast.error(error.message);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['alerts'] });
  };

  if (!user) return null;

  return (
    <AlertNotificationDialog
      key={current?.id}
      newAlert={current}
      onClose={handleClose}
      onAcknowledge={handleAcknowledge}
    />
  );
};
