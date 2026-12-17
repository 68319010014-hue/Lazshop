import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// หากไฟล์นี้อยู่ใน src/screens/auth/ ให้เปลี่ยน '../context/ShopContext' เป็น '../../context/ShopContext'
import { useShop } from '../context/ShopContext';

export default function LoginScreen({ navigation, onSwitchToRegister }) {
  const { login } = useShop();

  // แยกโหมดเข้าสู่ระบบ: 'user' (ผู้ซื้อ / ผู้ขาย) หรือ 'admin' (ผู้ดูแลระบบ)
  const [loginMode, setLoginMode] = useState('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isAdminMode = loginMode === 'admin';

  const handleLogin = async () => {
    if (submitting) return;

    if (!email.trim()) {
      Alert.alert('ข้อมูลไม่ครบ', 'กรุณากรอกอีเมล');
      return;
    }
    if (!password) {
      Alert.alert('ข้อมูลไม่ครบ', 'กรุณากรอกรหัสผ่าน');
      return;
    }
    if (isAdminMode && !adminKey.trim()) {
      Alert.alert(
        'กรุณากรอก Admin Key',
        'การเข้าสู่ระบบในฐานะผู้ดูแลระบบ (Admin) จำเป็นต้องกรอกรหัส Key ที่กำหนด'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(email, password, loginMode, adminKey);
      if (!result.success) {
        Alert.alert('เข้าสู่ระบบไม่สำเร็จ', result.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoRegister = () => {
    if (onSwitchToRegister) {
      onSwitchToRegister();
    } else if (navigation?.navigate) {
      navigation.navigate('Register');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* โลโก้ด้านบน */}
          <View style={styles.brandBox}>
            <View
              style={[
                styles.logoCircle,
                isAdminMode && styles.logoCircleAdmin,
              ]}
            >
              <Ionicons
                name={isAdminMode ? 'shield-checkmark' : 'bag-handle'}
                size={34}
                color="#FFFFFF"
              />
            </View>
            <Text style={styles.brandTitle}>LazShop</Text>
            <Text style={styles.brandSubtitle}>
              {isAdminMode
                ? 'ระบบจัดการสำหรับผู้ดูแลระบบ (Admin Portal)'
                : 'ช้อปปิ้งออนไลน์ครบวงจรสำหรับผู้ซื้อและผู้ขาย'}
            </Text>
          </View>

          {/* ปุ่มแยกเลือกประเภทการเข้าสู่ระบบ: ผู้ซื้อ/ผู้ขาย vs แอดมิน */}
          <View style={styles.modeSwitchContainer}>
            <TouchableOpacity
              style={[
                styles.modeBtn,
                !isAdminMode && styles.modeBtnUserActive,
              ]}
              onPress={() => {
                setLoginMode('user');
                setAdminKey('');
              }}
              activeOpacity={0.85}
            >
              <Ionicons
                name="people"
                size={18}
                color={!isAdminMode ? '#FFFFFF' : '#555555'}
              />
              <Text
                style={[
                  styles.modeBtnText,
                  !isAdminMode && styles.modeBtnTextActive,
                ]}
              >
                ผู้ซื้อ / ผู้ขาย
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeBtn,
                isAdminMode && styles.modeBtnAdminActive,
              ]}
              onPress={() => setLoginMode('admin')}
              activeOpacity={0.85}
            >
              <Ionicons
                name="shield-checkmark"
                size={18}
                color={isAdminMode ? '#FFFFFF' : '#0F146D'}
              />
              <Text
                style={[
                  styles.modeBtnText,
                  isAdminMode
                    ? styles.modeBtnTextActive
                    : styles.modeBtnAdminInactiveText,
                ]}
              >
                ผู้ดูแลระบบ (Admin)
              </Text>
            </TouchableOpacity>
          </View>

          {/* กล่องฟอร์มเข้าสู่ระบบ */}
          <View style={styles.formCard}>
            <Text style={styles.formHeading}>
              {isAdminMode
                ? 'เข้าสู่ระบบ Admin'
                : 'เข้าสู่ระบบผู้ใช้งาน'}
            </Text>

            <Text style={styles.label}>อีเมล</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="mail-outline" size={18} color="#888888" />
              <TextInput
                style={styles.input}
                placeholder="example@email.com"
                placeholderTextColor="#AAAAAA"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <Text style={styles.label}>รหัสผ่าน</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={18} color="#888888" />
              <TextInput
                style={styles.input}
                placeholder="กรอกรหัสผ่านของคุณ"
                placeholderTextColor="#AAAAAA"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color="#777777"
                />
              </TouchableOpacity>
            </View>

            {/* ช่องบังคับกรอก Admin Key เมื่อเลือกปุ่ม Admin */}
            {isAdminMode ? (
              <View style={styles.adminKeyBox}>
                <View style={styles.adminKeyHeader}>
                  <Ionicons name="key" size={16} color="#0F146D" />
                  <Text style={styles.adminKeyLabel}>
                    Admin Secret Key (บังคับกรอก) *
                  </Text>
                </View>
                <View style={[styles.inputWrapper, styles.adminKeyInputWrap]}>
                  <TextInput
                    style={styles.input}
                    placeholder="กรอกรหัส Key ของผู้ดูแลระบบ"
                    placeholderTextColor="#999999"
                    autoCapitalize="characters"
                    secureTextEntry
                    value={adminKey}
                    onChangeText={setAdminKey}
                  />
                </View>
                <Text style={styles.adminKeyHint}>
                  * ต้องระบุ Key ที่ถูกต้องจึงจะเข้าหน้าจัดการระบบ Admin ได้
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[
                styles.submitBtn,
                isAdminMode ? styles.submitBtnAdmin : styles.submitBtnUser,
                submitting && styles.submitBtnDisabled,
              ]}
              onPress={handleLogin}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name={isAdminMode ? 'shield-checkmark' : 'log-in-outline'}
                    size={20}
                    color="#FFFFFF"
                  />
                  <Text style={styles.submitBtnText}>
                    {isAdminMode
                      ? 'ยืนยัน Key และเข้าหน้า Admin'
                      : 'เข้าสู่ระบบ'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>ยังไม่มีบัญชีผู้ใช้งาน? </Text>
              <TouchableOpacity onPress={handleGoRegister}>
                <Text style={styles.registerLink}>สมัครสมาชิกที่นี่</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F57224',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    elevation: 3,
  },
  logoCircleAdmin: {
    backgroundColor: '#0F146D',
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F146D',
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#666666',
    marginTop: 4,
    textAlign: 'center',
  },
  modeSwitchContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 5,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E5F0',
    elevation: 2,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 6,
  },
  modeBtnUserActive: {
    backgroundColor: '#F57224',
  },
  modeBtnAdminActive: {
    backgroundColor: '#0F146D',
  },
  modeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555555',
  },
  modeBtnAdminInactiveText: {
    color: '#0F146D',
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
  },
  formHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#222222',
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444444',
    marginBottom: 6,
    marginTop: 10,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#222222',
    marginLeft: 8,
  },
  eyeBtn: {
    padding: 4,
  },
  adminKeyBox: {
    marginTop: 14,
    backgroundColor: '#EEF0FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C5CCF8',
  },
  adminKeyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  adminKeyLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F146D',
  },
  adminKeyInputWrap: {
    backgroundColor: '#FFFFFF',
    borderColor: '#0F146D',
  },
  adminKeyHint: {
    fontSize: 11,
    color: '#0F146D',
    marginTop: 6,
  },
  submitBtn: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    gap: 8,
  },
  submitBtnUser: {
    backgroundColor: '#F57224',
  },
  submitBtnAdmin: {
    backgroundColor: '#0F146D',
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  footerText: {
    fontSize: 13,
    color: '#666666',
  },
  registerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F57224',
  },
});