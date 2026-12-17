import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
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
import LoadingOverlay from '../components/LoadingOverlay';
import { ADMIN_SECRET_CODE, useShop } from '../context/ShopContext';
import { validateRegisterForm } from '../utils/validation';

const ROLE_OPTIONS = [
  { key: 'buyer', label: 'ผู้ซื้อ (Buyer)' },
  { key: 'seller', label: 'ผู้ขาย (Seller)' },
  { key: 'admin', label: 'ผู้ดูแลระบบ (Admin)' },
];

export default function RegisterScreen({ onNavigateLogin }) {
  const { register } = useShop();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('buyer');
  const [adminCode, setAdminCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    setAuthError('');
    const validation = validateRegisterForm({
      name,
      email,
      password,
      confirmPassword,
    });

    const nextErrors = { ...validation.errors };
    if (role === 'admin' && adminCode.trim() !== ADMIN_SECRET_CODE) {
      nextErrors.adminCode = 'รหัสสมัครแอดมินไม่ถูกต้อง (กรุณาตรวจสอบรหัส)';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const result = await register(name, email, password, role, adminCode);
      if (!result.success) {
        setAuthError(result.message);
        Alert.alert('สมัครสมาชิกไม่สำเร็จ', result.message);
      } else {
        Alert.alert('สมัครสมาชิกสำเร็จ', 'ยินดีต้อนรับเข้าสู่ LazShop!');
      }
    } catch {
      const fallbackMsg = 'เกิดข้อผิดพลาดในการสมัครสมาชิก กรุณาลองใหม่อีกครั้ง';
      setAuthError(fallbackMsg);
      Alert.alert('สมัครสมาชิกไม่สำเร็จ', fallbackMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LoadingOverlay visible={submitting} message="กำลังสร้างบัญชี..." />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={onNavigateLogin}
            >
              <Ionicons name="arrow-back" size={22} color="#0F146D" />
            </TouchableOpacity>
            <Text style={styles.brandTitle}>สร้างบัญชีใหม่</Text>
            <Text style={styles.brandSubtitle}>
              สมัครสมาชิกเพื่อเริ่มต้นใช้งาน LazShop
            </Text>
          </View>

          <View style={styles.card}>
            {authError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#D32F2F" />
                <Text style={styles.errorBannerText}>{authError}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>ชื่อ-นามสกุล</Text>
              <View
                style={[
                  styles.inputWrapper,
                  errors.name ? styles.inputError : null,
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={20}
                  color="#888888"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="กรอกชื่อ-นามสกุล"
                  placeholderTextColor="#AAAAAA"
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
                  }}
                />
              </View>
              {errors.name ? (
                <Text style={styles.fieldError}>{errors.name}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>อีเมล</Text>
              <View
                style={[
                  styles.inputWrapper,
                  errors.email ? styles.inputError : null,
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color="#888888"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="กรอกอีเมลของคุณ"
                  placeholderTextColor="#AAAAAA"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
                  }}
                />
              </View>
              {errors.email ? (
                <Text style={styles.fieldError}>{errors.email}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>รหัสผ่าน</Text>
              <View
                style={[
                  styles.inputWrapper,
                  errors.password ? styles.inputError : null,
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color="#888888"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  placeholderTextColor="#AAAAAA"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errors.password) {
                      setErrors((prev) => ({ ...prev, password: null }));
                    }
                  }}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#888888"
                  />
                </TouchableOpacity>
              </View>
              {errors.password ? (
                <Text style={styles.fieldError}>{errors.password}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>ยืนยันรหัสผ่าน</Text>
              <View
                style={[
                  styles.inputWrapper,
                  errors.confirmPassword ? styles.inputError : null,
                ]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color="#888888"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  placeholderTextColor="#AAAAAA"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (errors.confirmPassword) {
                      setErrors((prev) => ({ ...prev, confirmPassword: null }));
                    }
                  }}
                />
              </View>
              {errors.confirmPassword ? (
                <Text style={styles.fieldError}>{errors.confirmPassword}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>ประเภทบัญชี</Text>
              <View style={styles.roleRow}>
                {ROLE_OPTIONS.map((item) => {
                  const active = role === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[
                        styles.roleChip,
                        active && styles.roleChipActive,
                      ]}
                      onPress={() => {
                        setRole(item.key);
                        if (errors.adminCode) {
                          setErrors((prev) => ({ ...prev, adminCode: null }));
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.roleChipText,
                          active && styles.roleChipTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {role === 'admin' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>รหัสลับสำหรับผู้ดูแลระบบ</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    errors.adminCode ? styles.inputError : null,
                  ]}
                >
                  <Ionicons
                    name="key-outline"
                    size={20}
                    color="#888888"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="กรอกรหัสสมัครแอดมิน"
                    placeholderTextColor="#AAAAAA"
                    autoCapitalize="characters"
                    value={adminCode}
                    onChangeText={(text) => {
                      setAdminCode(text);
                      if (errors.adminCode) {
                        setErrors((prev) => ({ ...prev, adminCode: null }));
                      }
                    }}
                  />
                </View>
                {errors.adminCode ? (
                  <Text style={styles.fieldError}>{errors.adminCode}</Text>
                ) : null}
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryButton, submitting && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={submitting}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>สมัครสมาชิก</Text>
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>มีบัญชีอยู่แล้ว? </Text>
              <TouchableOpacity onPress={onNavigateLogin}>
                <Text style={styles.linkText}>เข้าสู่ระบบ</Text>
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
  header: {
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F146D',
  },
  brandSubtitle: {
    fontSize: 14,
    color: '#666666',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDECEA',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F5C2C7',
  },
  errorBannerText: {
    color: '#D32F2F',
    fontSize: 13,
    marginLeft: 8,
    flex: 1,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444444',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 48,
  },
  inputError: {
    borderColor: '#D32F2F',
    backgroundColor: '#FFF8F8',
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#222222',
  },
  fieldError: {
    color: '#D32F2F',
    fontSize: 12,
    marginTop: 4,
  },
  primaryButton: {
    backgroundColor: '#F57224',
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  footerText: {
    fontSize: 14,
    color: '#666666',
  },
  linkText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F57224',
  },
  roleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F2F3F7',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  roleChipActive: {
    backgroundColor: '#0F146D',
    borderColor: '#0F146D',
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#555555',
  },
  roleChipTextActive: {
    color: '#FFFFFF',
  },
});
