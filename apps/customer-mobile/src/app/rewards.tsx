import { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { Award, Gift, TicketCheck } from 'lucide-react-native';
import { LOYALTY_REWARDS, useAppStore } from '../store/useAppStore';

export default function RewardsScreen() {
  const {
    loyaltyPoints,
    lifetimeLoyaltyPoints,
    redeemedRewards,
    redeemReward,
  } = useAppStore();
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  const [notice, setNotice] = useState('');

  const background = dark ? '#111' : '#faf9f8';
  const surface = dark ? '#1e1e1e' : '#fff';
  const border = dark ? '#333' : '#efe0d8';
  const primary = dark ? '#f5f5f5' : '#1a1c1c';
  const secondary = dark ? '#9a9a9a' : '#594139';
  const nextTierPoints = 3000;
  const progress = Math.min(100, Math.round((lifetimeLoyaltyPoints / nextTierPoints) * 100));
  const tier = lifetimeLoyaltyPoints >= nextTierPoints ? 'Platinum' : 'Silver';

  const handleRedeem = (rewardId: string, title: string) => {
    if (redeemReward(rewardId)) {
      setNotice(`${title} added to your vouchers.`);
    } else {
      setNotice('You do not have enough points for that reward.');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <Text style={{ color: primary, fontSize: 28, fontWeight: '900' }}>Rewards</Text>
        <Text style={{ color: secondary, fontSize: 13, marginTop: 4, marginBottom: 18 }}>
          Earn 10 points for every dollar spent when an order is delivered.
        </Text>

        <View style={{ backgroundColor: '#c2410c', borderRadius: 22, padding: 20, marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Award size={20} color="#fff" />
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>
              {tier.toUpperCase()} MEMBER
            </Text>
          </View>
          <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 34, fontWeight: '900', marginTop: 18 }}>
            {loyaltyPoints.toLocaleString()}
          </Text>
          <Text style={{ color: '#ffedd5', fontSize: 12, fontWeight: '700' }}>AVAILABLE POINTS</Text>
          <View style={{ height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 18 }}>
            <View style={{ width: `${progress}%`, height: 7, borderRadius: 4, backgroundColor: '#fff' }} />
          </View>
          <Text style={{ color: '#ffedd5', fontSize: 12, marginTop: 8 }}>
            {Math.max(0, nextTierPoints - lifetimeLoyaltyPoints).toLocaleString()} lifetime points to Platinum
          </Text>
        </View>

        {notice ? (
          <Text accessibilityRole="alert" style={{ color: '#15803d', fontWeight: '700', marginBottom: 12 }}>
            {notice}
          </Text>
        ) : null}

        <Text style={{ color: primary, fontSize: 19, fontWeight: '900', marginBottom: 10 }}>
          Redeem points
        </Text>
        {LOYALTY_REWARDS.map((reward) => {
          const canRedeem = loyaltyPoints >= reward.pointsCost;
          return (
            <View
              key={reward.id}
              style={{
                backgroundColor: surface,
                borderColor: border,
                borderWidth: 1,
                borderRadius: 18,
                padding: 16,
                marginBottom: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Gift size={20} color="#f97316" />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: primary, fontSize: 14, fontWeight: '800' }}>{reward.title}</Text>
                  <Text style={{ color: secondary, fontSize: 12, marginTop: 4 }}>{reward.description}</Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: !canRedeem }}
                disabled={!canRedeem}
                onPress={() => handleRedeem(reward.id, reward.title)}
                style={{
                  backgroundColor: canRedeem ? '#f97316' : dark ? '#383a39' : '#f3f3f3',
                  borderRadius: 12,
                  padding: 12,
                  alignItems: 'center',
                  marginTop: 14,
                }}
              >
                <Text style={{ color: canRedeem ? '#fff' : secondary, fontWeight: '800', fontSize: 13 }}>
                  {canRedeem ? `Redeem for ${reward.pointsCost} pts` : `Need ${reward.pointsCost - loyaltyPoints} more pts`}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <Text style={{ color: primary, fontSize: 19, fontWeight: '900', marginTop: 10, marginBottom: 10 }}>
          My vouchers
        </Text>
        {redeemedRewards.length ? redeemedRewards.map((reward, index) => (
          <View
            key={`${reward.id}-${reward.redeemedAt}-${index}`}
            style={{
              backgroundColor: surface,
              borderColor: border,
              borderWidth: 1,
              borderRadius: 16,
              padding: 14,
              marginBottom: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <TicketCheck size={20} color="#16a34a" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: primary, fontWeight: '800', fontSize: 13 }}>{reward.title}</Text>
              <Text selectable style={{ color: '#f97316', fontWeight: '800', fontSize: 12, marginTop: 3 }}>
                {reward.promoCode}
              </Text>
              <Text style={{ color: reward.usesRemaining > 0 ? '#15803d' : secondary, fontSize: 11, marginTop: 3 }}>
                {reward.usesRemaining > 0
                  ? `${reward.usesRemaining} use${reward.usesRemaining === 1 ? '' : 's'} remaining`
                  : 'Used'}
              </Text>
            </View>
          </View>
        )) : (
          <View style={{ borderColor: border, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, padding: 18 }}>
            <Text style={{ color: secondary, textAlign: 'center', fontSize: 13 }}>
              Redeemed vouchers will appear here.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
