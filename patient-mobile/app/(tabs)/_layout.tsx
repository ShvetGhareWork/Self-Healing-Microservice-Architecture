import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/auth/AuthContext';
import { ehrTokens } from '../../src/theme/ehrTokens';

function TabDot({ focused }: { focused: boolean }) {
  return (
    <View
      style={{
        width: 18,
        height: 2,
        borderRadius: 1,
        backgroundColor: focused ? ehrTokens.colors.primaryBlue : 'transparent',
        marginBottom: 2,
      }}
    />
  );
}

export default function TabLayout() {
  const { logout } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 14);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: ehrTokens.colors.primaryBlue,
        tabBarInactiveTintColor: ehrTokens.colors.textSecondary,
        tabBarStyle: {
          backgroundColor: ehrTokens.colors.panelBg,
          borderTopColor: ehrTokens.colors.panelBorder,
          borderTopWidth: 1,
          height: 48 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: ehrTokens.fonts.sans,
          fontSize: 12,
          fontWeight: '600',
        },
        tabBarIconStyle: {
          height: 8,
        },
        headerStyle: {
          backgroundColor: ehrTokens.colors.headerBg,
          borderBottomWidth: 1,
          borderBottomColor: ehrTokens.colors.panelBorder,
        },
        headerTitleStyle: {
          fontFamily: ehrTokens.fonts.sans,
          fontSize: 14,
          fontWeight: '700',
          color: ehrTokens.colors.textPrimary,
        },
        headerShadowVisible: false,
        headerRight: () => (
          <TouchableOpacity
            onPress={handleLogout}
            style={styles.logoutButton}
            activeOpacity={0.7}
          >
            <Text style={styles.logoutText}>Sign out</Text>
          </TouchableOpacity>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'My Profile',
          tabBarLabel: 'Overview',
          headerTitle: 'MEDICORE EHR | Patient Portal',
          tabBarIcon: ({ focused }) => <TabDot focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: 'Appointments',
          tabBarLabel: 'Appointments',
          headerTitle: 'MEDICORE EHR | Appointments',
          tabBarIcon: ({ focused }) => <TabDot focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="records"
        options={{
          title: 'Health Records',
          tabBarLabel: 'Records',
          headerTitle: 'MEDICORE EHR | Health Records',
          tabBarIcon: ({ focused }) => <TabDot focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  logoutButton: {
    marginRight: 14,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: ehrTokens.radii.control,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    backgroundColor: ehrTokens.colors.tableHeaderBg,
  },
  logoutText: {
    fontFamily: ehrTokens.fonts.sans,
    color: ehrTokens.colors.primaryBlue,
    fontSize: 12,
    fontWeight: '600',
  },
});
