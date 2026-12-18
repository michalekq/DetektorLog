import { getSupabase } from '@/lib/auth';
import { loadPlanStarted, loadStoredPlan } from '@/lib/plans';

/**
 * Pushes subscription metadata (email, plan, period start) to the
 * `subscriptions` table. Never sends find data, photos or GPS.
 */
export async function syncSubscription(userId: string, email: string): Promise<void> {
  try {
    await getSupabase()
      .from('subscriptions')
      .upsert(
        {
          user_id: userId,
          email,
          plan: loadStoredPlan(),
          period_started: loadPlanStarted(),
        },
        { onConflict: 'user_id' }
      );
  } catch {
    // cloud sync is best-effort; the app stays fully functional offline
  }
}
