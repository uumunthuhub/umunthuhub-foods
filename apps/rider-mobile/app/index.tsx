import { useEffect, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bike,
  Check,
  CheckCircle2,
  Clock3,
  MapPin,
  PackageCheck,
  Phone,
  Wallet,
} from 'lucide-react-native';
import type { RiderJob } from '@umunthuhub/shared-types';
import { useRiderStore } from '../store/useRiderStore';

type DashboardTab = 'offers' | 'active' | 'earnings';

const statusLabels: Record<RiderJob['status'], string> = {
  offered: 'New offer',
  accepted: 'Accepted',
  at_pickup: 'At restaurant',
  picked_up: 'Picked up',
  at_dropoff: 'At customer',
  completed: 'Completed',
  declined: 'Declined',
};

const nextAction: Partial<Record<RiderJob['status'], string>> = {
  accepted: 'Arrived at restaurant',
  at_pickup: 'Confirm pickup',
  picked_up: 'Arrived at customer',
  at_dropoff: 'Complete delivery',
};

function formatMoney(amount: number) {
  return `MWK ${amount.toLocaleString()}`;
}

export default function RiderDashboard() {
  const {
    jobs,
    isAuthenticated,
    isLoading,
    error,
    signIn,
    loadJobs,
    acceptJob,
    declineJob,
    advanceJob,
    toggleChecklistItem,
  } = useRiderStore();
  const [tab, setTab] = useState<DashboardTab>('offers');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      void loadJobs();
    }
  }, [isAuthenticated, loadJobs]);
  const dark = useColorScheme() === 'dark';
  const background = dark ? '#111312' : '#f7f7f5';
  const surface = dark ? '#202321' : '#ffffff';
  const border = dark ? '#343936' : '#e8e9e6';
  const primary = dark ? '#f5f5f5' : '#18201b';
  const secondary = dark ? '#b7c0ba' : '#657069';
  const offeredJobs = jobs.filter((job) => job.status === 'offered');
  const activeJobs = jobs.filter(
    (job) => !['offered', 'declined', 'completed'].includes(job.status)
  );
  const completedJobs = jobs.filter((job) => job.status === 'completed');
  const totalEarnings = completedJobs.reduce((total, job) => total + job.payout, 0);

  const tabs: { id: DashboardTab; label: string }[] = [
    { id: 'offers', label: `Offers${offeredJobs.length ? ` (${offeredJobs.length})` : ''}` },
    { id: 'active', label: `Active${activeJobs.length ? ` (${activeJobs.length})` : ''}` },
    { id: 'earnings', label: 'Earnings' },
  ];

  const renderJob = (job: RiderJob) => (
    <View
      key={job.id}
      style={{
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        borderRadius: 20,
        padding: 16,
        marginBottom: 14,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: primary, fontSize: 17, fontWeight: '800' }}>{job.tenantName}</Text>
          <Text style={{ color: secondary, fontSize: 12, marginTop: 4 }}>
            {job.orderNumber} · {job.distanceKm.toFixed(1)} km · ~{job.estimatedMinutes} min
          </Text>
        </View>
        <Text style={{ color: '#13834b', fontWeight: '900' }}>{formatMoney(job.payout)}</Text>
      </View>

      <View style={{ borderTopColor: border, borderTopWidth: 1, marginTop: 14, paddingTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <MapPin size={17} color="#ed6b24" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: primary, fontSize: 13, fontWeight: '700' }}>Pickup</Text>
            <Text style={{ color: secondary, fontSize: 12, marginTop: 2 }}>{job.tenantAddress}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <Bike size={17} color="#ed6b24" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: primary, fontSize: 13, fontWeight: '700' }}>{job.customerName}</Text>
            <Text style={{ color: secondary, fontSize: 12, marginTop: 2 }}>{job.customerAddress}</Text>
          </View>
        </View>
      </View>

      <View style={{ backgroundColor: dark ? '#292e2b' : '#f4f6f3', borderRadius: 12, padding: 12, marginTop: 12 }}>
        <Text style={{ color: primary, fontSize: 12, fontWeight: '800', marginBottom: 5 }}>
          {job.itemsCount} items · {job.orderNumber}
        </Text>
        {job.itemsList.map((item) => (
          <Text key={item} style={{ color: secondary, fontSize: 12, marginTop: 2 }}>{item}</Text>
        ))}
        {job.deliveryNotes ? (
          <Text style={{ color: secondary, fontSize: 12, marginTop: 8 }}>
            Note: {job.deliveryNotes}
          </Text>
        ) : null}
      </View>

      {job.status === 'offered' ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => declineJob(job.id)}
            style={{ flex: 1, borderColor: border, borderWidth: 1, borderRadius: 12, padding: 13, alignItems: 'center' }}
          >
            <Text style={{ color: secondary, fontWeight: '800' }}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => acceptJob(job.id)}
            style={{ flex: 1, backgroundColor: '#ed6b24', borderRadius: 12, padding: 13, alignItems: 'center' }}
          >
            <Text style={{ color: '#fff', fontWeight: '800' }}>Accept offer</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={{ borderTopColor: border, borderTopWidth: 1, marginTop: 14, paddingTop: 12 }}>
            <Text style={{ color: '#ed6b24', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' }}>
              {statusLabels[job.status]}
            </Text>
            {job.status === 'accepted' || job.status === 'at_pickup' ? (
              <View style={{ marginTop: 10, gap: 8 }}>
                {job.checklist.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.checked }}
                    onPress={() => toggleChecklistItem(job.id, item.id)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}
                  >
                    <View style={{
                      width: 20,
                      height: 20,
                      borderRadius: 6,
                      borderColor: item.checked ? '#13834b' : border,
                      borderWidth: 1,
                      backgroundColor: item.checked ? '#13834b' : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      {item.checked ? <Check size={13} color="#fff" /> : null}
                    </View>
                    <Text style={{ color: secondary, fontSize: 12, flex: 1 }}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => advanceJob(job.id)}
            style={{ backgroundColor: '#ed6b24', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 14 }}
          >
            <Text style={{ color: '#fff', fontWeight: '800' }}>{nextAction[job.status]}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <View>
            <Text style={{ color: primary, fontSize: 26, fontWeight: '900' }}>Rider Hub</Text>
            <Text style={{ color: secondary, fontSize: 13, marginTop: 3 }}>Good day, Leo · Blantyre</Text>
          </View>
          <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: '#ed6b24', alignItems: 'center', justifyContent: 'center' }}>
            <Bike size={24} color="#fff" />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
          <View style={{ flex: 1, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 14 }}>
            <Wallet size={18} color="#13834b" />
            <Text style={{ color: primary, fontSize: 18, fontWeight: '900', marginTop: 10 }}>{formatMoney(totalEarnings)}</Text>
            <Text style={{ color: secondary, fontSize: 11, marginTop: 2 }}>Today&apos;s earnings</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 14 }}>
            <PackageCheck size={18} color="#ed6b24" />
            <Text style={{ color: primary, fontSize: 18, fontWeight: '900', marginTop: 10 }}>{completedJobs.length}</Text>
            <Text style={{ color: secondary, fontSize: 11, marginTop: 2 }}>Deliveries today</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 14 }}>
            <Clock3 size={18} color="#4b84d6" />
            <Text style={{ color: primary, fontSize: 18, fontWeight: '900', marginTop: 10 }}>{activeJobs.length}</Text>
            <Text style={{ color: secondary, fontSize: 11, marginTop: 2 }}>Active trips</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: dark ? '#202321' : '#e9ece8', borderRadius: 14, padding: 4, marginBottom: 18 }}>
          {tabs.map((item) => (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item.id }}
              onPress={() => setTab(item.id)}
              style={{ flex: 1, backgroundColor: tab === item.id ? surface : 'transparent', borderRadius: 11, paddingVertical: 11, alignItems: 'center' }}
            >
              <Text style={{ color: tab === item.id ? primary : secondary, fontSize: 12, fontWeight: '800' }}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'offers' ? (
          <>
            <Text style={{ color: primary, fontSize: 18, fontWeight: '900', marginBottom: 12 }}>Available deliveries</Text>
            {offeredJobs.length ? offeredJobs.map(renderJob) : (
              <View style={{ alignItems: 'center', backgroundColor: surface, borderRadius: 18, padding: 26 }}>
                <CheckCircle2 size={32} color="#13834b" />
                <Text style={{ color: primary, fontWeight: '800', marginTop: 10 }}>You&apos;re all caught up</Text>
                <Text style={{ color: secondary, fontSize: 12, marginTop: 4, textAlign: 'center' }}>New delivery offers will show here.</Text>
              </View>
            )}
          </>
        ) : null}

        {tab === 'active' ? (
          <>
            <Text style={{ color: primary, fontSize: 18, fontWeight: '900', marginBottom: 12 }}>Active trips</Text>
            {activeJobs.length ? activeJobs.map(renderJob) : (
              <View style={{ alignItems: 'center', backgroundColor: surface, borderRadius: 18, padding: 26 }}>
                <Bike size={32} color={secondary} />
                <Text style={{ color: primary, fontWeight: '800', marginTop: 10 }}>No active trips</Text>
                <Text style={{ color: secondary, fontSize: 12, marginTop: 4 }}>Accept an offer to start a delivery.</Text>
              </View>
            )}
          </>
        ) : null}

        {tab === 'earnings' ? (
          <>
            <Text style={{ color: primary, fontSize: 18, fontWeight: '900', marginBottom: 12 }}>Earnings summary</Text>
            <View style={{ backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 18, padding: 18 }}>
              <Text style={{ color: secondary, fontSize: 12 }}>Completed deliveries</Text>
              {completedJobs.length ? completedJobs.map((job) => (
                <View key={job.id} style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomColor: border, borderBottomWidth: 1, paddingVertical: 14 }}>
                  <View>
                    <Text style={{ color: primary, fontSize: 13, fontWeight: '800' }}>{job.orderNumber}</Text>
                    <Text style={{ color: secondary, fontSize: 11, marginTop: 3 }}>{job.tenantName}</Text>
                  </View>
                  <Text style={{ color: '#13834b', fontWeight: '900' }}>{formatMoney(job.payout)}</Text>
                </View>
              )) : (
                <Text style={{ color: secondary, fontSize: 12, marginTop: 12 }}>Complete a delivery to see your earnings here.</Text>
              )}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14 }}>
                <Text style={{ color: primary, fontWeight: '900' }}>Total</Text>
                <Text style={{ color: '#13834b', fontWeight: '900' }}>{formatMoney(totalEarnings)}</Text>
              </View>
            </View>
          </>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 }}>
          <Phone size={14} color={secondary} />
          <Text style={{ color: secondary, fontSize: 11 }}>Umunthuhub Rider · Live Dispatch</Text>
        </View>
        {!isAuthenticated ? (
          <View style={{ backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 18, padding: 16, marginTop: 16, gap: 10 }}>
            <Text style={{ color: primary, fontWeight: '800', fontSize: 15 }}>Sign in to load live dispatches</Text>
            {error ? <Text style={{ color: '#c62828', fontSize: 12 }}>{error}</Text> : null}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Rider email"
              placeholderTextColor={secondary}
              autoCapitalize="none"
              keyboardType="email-address"
              style={{ borderColor: border, borderWidth: 1, borderRadius: 12, padding: 10, color: primary }}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={secondary}
              secureTextEntry
              style={{ borderColor: border, borderWidth: 1, borderRadius: 12, padding: 10, color: primary }}
            />
            <TouchableOpacity
              onPress={() => void signIn(email, password)}
              disabled={isLoading}
              style={{ backgroundColor: '#13834b', borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}
            >
              <Text style={{ color: '#ffffff', fontWeight: '800' }}>{isLoading ? 'Signing in...' : 'Sign In'}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
