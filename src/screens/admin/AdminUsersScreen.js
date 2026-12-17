import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from '../../components/LoadingOverlay';
import { db } from '../../config/firebase';
import { useShop } from '../../context/ShopContext';
import { setUserBanStatus } from '../../services/adminService';

const WARNING_PRESETS = [
  'ละเมิดกฎการใช้งานของแพลตฟอร์ม',
  'ลงขายสินค้าต้องห้ามหรือข้อมูลเท็จ',
  'มีพฤติกรรมฉ้อโกงหรือไม่เหมาะสมกับผู้ใช้งานอื่น',
];

function getRoleBadgeStyle(role) {
  if (role === 'admin') {
    return { bg: '#0F146D', label: 'แอดมิน (Admin)' };
  }
  if (role === 'seller') {
    return { bg: '#F57224', label: 'คนขาย (Seller)' };
  }
  return { bg: '#2E7D32', label: 'คนซื้อ (Buyer)' };
}

function formatLastSeen(lastSeen) {
  if (!lastSeen?.seconds) return 'ออฟไลน์';
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - lastSeen.seconds);
  if (diffSec < 60) return 'เมื่อสักครู่';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} นาทีที่แล้ว`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} ชม. ที่แล้ว`;
  return `${Math.floor(diffSec / 86400)} วันที่แล้ว`;
}

export default function AdminUsersScreen() {
  const { user, logout } = useShop();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [manageModalVisible, setManageModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [modalActionMode, setModalActionMode] = useState('ban');
  const [messageText, setMessageText] = useState(WARNING_PRESETS[0]);

  useEffect(() => {
    let isMounted = true;
    const usersRef = collection(db, 'users');

    // ดึงข้อมูลครั้งแรกทันทีกันค้าง
    getDocs(usersRef)
      .then((snap) => {
        if (!isMounted) return;
        const initialList = snap.docs.map((d) => ({
          id: d.id,
          uid: d.id,
          ...d.data(),
        }));
        if (initialList.length > 0) {
          setUsers(initialList);
          setLoading(false);
        }
      })
      .catch(() => { });

    // ติดตามรายชื่อผู้ใช้ทั้งหมดแบบ Real-time โดยไม่ตัดเอกสารใดออก
    const unsubscribe = onSnapshot(
      usersRef,
      (snapshot) => {
        if (!isMounted) return;
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          uid: d.id,
          ...d.data(),
        }));
        // เรียงให้คนออนไลน์ขึ้นก่อน ตามด้วยเวลาล่าสุด
        list.sort((a, b) => {
          const onlineDiff = (b.isOnline ? 1 : 0) - (a.isOnline ? 1 : 0);
          if (onlineDiff !== 0) return onlineDiff;
          return (b.lastSeen?.seconds || 0) - (a.lastSeen?.seconds || 0);
        });
        setUsers(list);
        setLoading(false);
      },
      () => {
        if (isMounted) setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const displayUsers = useMemo(() => {
    const map = new Map();
    users.forEach((u) => {
      const key = u.uid || u.id;
      if (key) map.set(key, u);
    });

    if (user?.uid && !map.has(user.uid)) {
      map.set(user.uid, {
        id: user.uid,
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'ผู้ดูแลระบบ',
        role: 'admin',
        isOnline: true,
        isBanned: false,
      });
    }
    return Array.from(map.values());
  }, [users, user]);

  const stats = useMemo(() => {
    let online = 0;
    let offline = 0;
    let buyers = 0;
    let sellers = 0;
    let banned = 0;

    displayUsers.forEach((u) => {
      if (u.isOnline) online += 1;
      else offline += 1;

      const role = u.role || 'buyer';
      if (role === 'seller') sellers += 1;
      else if (role === 'buyer') buyers += 1;

      if (u.isBanned) banned += 1;
    });

    return {
      total: displayUsers.length,
      online,
      offline,
      buyers,
      sellers,
      banned,
    };
  }, [displayUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayUsers.filter((u) => {
      const role = u.role || 'buyer';
      const isOnline = Boolean(u.isOnline);

      if (filterType === 'online' && !isOnline) return false;
      if (filterType === 'offline' && isOnline) return false;
      if (filterType === 'buyer' && role !== 'buyer') return false;
      if (filterType === 'seller' && role !== 'seller') return false;
      if (filterType === 'banned' && !u.isBanned) return false;

      if (!q) return true;
      const name = (u.fullName || u.displayName || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [displayUsers, filterType, searchQuery]);

  const handleAdminLogout = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('ต้องการออกจากระบบผู้ดูแล (Admin) ใช่หรือไม่?')) {
        logout();
      }
      return;
    }
    Alert.alert('ออกจากระบบ', 'ต้องการออกจากระบบผู้ดูแล (Admin) ใช่หรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      { text: 'ออกจากระบบ', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const openActionModal = (targetUser, mode) => {
    const targetUid = targetUser.id || targetUser.uid;
    if (targetUid === user?.uid) {
      Alert.alert('ไม่อนุญาต', 'ไม่สามารถดำเนินการกับบัญชีแอดมินของตัวเองได้');
      return;
    }
    setSelectedUser(targetUser);
    setModalActionMode(mode);
    setMessageText(
      mode === 'ban'
        ? WARNING_PRESETS[0]
        : 'กรุณาตรวจสอบการลงสินค้าและการให้บริการของคุณให้เป็นไปตามกฎของแอพ'
    );
    setManageModalVisible(true);
  };

  const handleConfirmAction = async () => {
    if (!selectedUser) return;
    const targetUid = selectedUser.id || selectedUser.uid;
    const cleanMsg =
      messageText.trim() ||
      'บัญชีของคุณได้รับคำเตือนจากผู้ดูแลระบบ กรุณาปฏิบัติตามกฎของแอพ';

    setManageModalVisible(false);
    setUpdating(true);

    try {
      if (modalActionMode === 'ban') {
        await Promise.allSettled([
          setUserBanStatus(targetUid, true),
          updateDoc(doc(db, 'users', targetUid), {
            isBanned: true,
            isOnline: false,
            banReason: cleanMsg,
            bannedAt: serverTimestamp(),
          }),
        ]);
        Alert.alert('สำเร็จ', `ระงับบัญชี "${selectedUser.email}" แล้ว`);
      } else {
        await updateDoc(doc(db, 'users', targetUid), {
          adminWarning: cleanMsg,
          warnedAt: serverTimestamp(),
        });
        Alert.alert('ส่งคำเตือนสำเร็จ', `ส่งแจ้งเตือนไปยัง "${selectedUser.email}" แล้ว`);
      }
    } catch {
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่');
    } finally {
      setUpdating(false);
      setSelectedUser(null);
    }
  };

  const handleUnban = (targetUser) => {
    const targetUid = targetUser.id || targetUser.uid;
    Alert.alert('ยืนยันการปลดแบน', `ปลดแบนบัญชี "${targetUser.email}" ใช่หรือไม่?`, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ปลดแบน',
        onPress: async () => {
          setUpdating(true);
          try {
            await Promise.allSettled([
              setUserBanStatus(targetUid, false),
              updateDoc(doc(db, 'users', targetUid), {
                isBanned: false,
                banReason: '',
                unbannedAt: serverTimestamp(),
              }),
            ]);
            Alert.alert('สำเร็จ', 'ปลดแบนบัญชีผู้ใช้แล้ว');
          } catch {
            Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถปลดแบนได้');
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const handleChangeRole = (targetUser) => {
    const targetUid = targetUser.id || targetUser.uid;
    if (targetUid === user?.uid) return;

    const currentRole = targetUser.role || 'buyer';
    const nextRole = currentRole === 'seller' ? 'buyer' : 'seller';
    const nextLabel = nextRole === 'seller' ? 'คนขาย (Seller)' : 'คนซื้อ (Buyer)';

    Alert.alert(
      'เปลี่ยนประเภทบัญชี',
      `เปลี่ยนสิทธิ์ของ "${targetUser.email}" เป็น "${nextLabel}" ใช่หรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ยืนยัน',
          onPress: async () => {
            setUpdating(true);
            try {
              await updateDoc(doc(db, 'users', targetUid), {
                role: nextRole,
                updatedAt: serverTimestamp(),
              });
              Alert.alert('สำเร็จ', `เปลี่ยนเป็น ${nextLabel} เรียบร้อยแล้ว`);
            } catch {
              Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถเปลี่ยนสิทธิ์ได้');
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteUserRecord = (targetUser) => {
    const targetUid = targetUser.id || targetUser.uid;
    if (targetUid === user?.uid) return;

    Alert.alert(
      'ลบข้อมูลผู้ใช้งาน',
      `ลบข้อมูลบัญชี "${targetUser.email}" ออกจากระบบถาวรใช่หรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ลบถาวร',
          style: 'destructive',
          onPress: async () => {
            setUpdating(true);
            try {
              await deleteDoc(doc(db, 'users', targetUid));
              Alert.alert('ลบสำเร็จ', 'ลบข้อมูลผู้ใช้ออกจากระบบแล้ว');
            } catch {
              Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถลบข้อมูลผู้ใช้ได้');
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LoadingOverlay visible={updating} message="กำลังอัปเดตข้อมูล..." />

      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>จัดการผู้ใช้งานทั้งแอพ</Text>
            <Text style={styles.headerSubtitle}>
              ทั้งหมด {stats.total} บัญชี • ออนไลน์ {stats.online} คน • ออฟไลน์{' '}
              {stats.offline} คน
            </Text>
          </View>
          <TouchableOpacity
            style={styles.logoutHeaderBtn}
            onPress={handleAdminLogout}
          >
            <Ionicons name="log-out-outline" size={16} color="#FFFFFF" />
            <Text style={styles.logoutHeaderText}>ออกระบบ</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <View style={[styles.statBox, { borderTopColor: '#10B981' }]}>
          <Text style={[styles.statCount, { color: '#10B981' }]}>
            {stats.online}
          </Text>
          <Text style={styles.statTitle}>ออนไลน์</Text>
        </View>
        <View style={[styles.statBox, { borderTopColor: '#6B7280' }]}>
          <Text style={[styles.statCount, { color: '#6B7280' }]}>
            {stats.offline}
          </Text>
          <Text style={styles.statTitle}>ออฟไลน์</Text>
        </View>
        <View style={[styles.statBox, { borderTopColor: '#2E7D32' }]}>
          <Text style={[styles.statCount, { color: '#2E7D32' }]}>
            {stats.buyers}
          </Text>
          <Text style={styles.statTitle}>คนซื้อ</Text>
        </View>
        <View style={[styles.statBox, { borderTopColor: '#F57224' }]}>
          <Text style={[styles.statCount, { color: '#F57224' }]}>
            {stats.sellers}
          </Text>
          <Text style={styles.statTitle}>คนขาย</Text>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color="#888888" />
        <TextInput
          style={styles.searchInput}
          placeholder="ค้นหาชื่อหรืออีเมลผู้ใช้งาน..."
          placeholderTextColor="#999999"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#999999" />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={{ height: 46 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterTabs}
        >
          {[
            { key: 'all', label: `ทั้งหมด (${stats.total})` },
            { key: 'online', label: `🟢 ออนไลน์ (${stats.online})` },
            { key: 'offline', label: `⚪ ออฟไลน์ (${stats.offline})` },
            { key: 'buyer', label: `คนซื้อ (${stats.buyers})` },
            { key: 'seller', label: `คนขาย (${stats.sellers})` },
            { key: 'banned', label: `ถูกแบน (${stats.banned})` },
          ].map((tab) => {
            const isActive = filterType === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterTab, isActive && styles.filterTabActive]}
                onPress={() => setFilterType(tab.key)}
              >
                <Text
                  style={[
                    styles.filterTabText,
                    isActive && styles.filterTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#0F146D" />
        </View>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id || item.uid}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const roleInfo = getRoleBadgeStyle(item.role);
            const isSelf = (item.uid || item.id) === user?.uid;
            const isBanned = Boolean(item.isBanned);
            const isOnline = Boolean(item.isOnline);

            return (
              <View
                style={[styles.userCard, isBanned && styles.userCardBanned]}
              >
                <View style={styles.userTopRow}>
                  <View style={styles.userInfo}>
                    <View style={styles.nameWithStatus}>
                      <View
                        style={[
                          styles.onlineDot,
                          { backgroundColor: isOnline ? '#10B981' : '#9CA3AF' },
                        ]}
                      />
                      <Text style={styles.userName} numberOfLines={1}>
                        {item.fullName || item.displayName || 'สมาชิก LazShop'}
                        {isSelf ? ' (คุณ)' : ''}
                      </Text>
                    </View>
                    <Text style={styles.userEmail}>{item.email || '-'}</Text>
                    <Text style={styles.presenceText}>
                      สถานะ:{' '}
                      <Text
                        style={{
                          fontWeight: '700',
                          color: isOnline ? '#059669' : '#6B7280',
                        }}
                      >
                        {isOnline
                          ? 'ออนไลน์อยู่ตอนนี้'
                          : `ออฟไลน์ (${formatLastSeen(item.lastSeen)})`}
                      </Text>
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.roleBadge,
                      { backgroundColor: roleInfo.bg },
                    ]}
                  >
                    <Text style={styles.roleBadgeText}>{roleInfo.label}</Text>
                  </View>
                </View>

                {isBanned && item.banReason ? (
                  <View style={styles.warningBox}>
                    <Ionicons name="warning" size={14} color="#C62828" />
                    <Text style={styles.warningText}>
                      ถูกแบน: {item.banReason}
                    </Text>
                  </View>
                ) : null}

                {!isSelf ? (
                  <View style={styles.adminControlsRow}>
                    <TouchableOpacity
                      style={[styles.ctrlBtn, { backgroundColor: '#EEF2FF' }]}
                      onPress={() => handleChangeRole(item)}
                    >
                      <Ionicons name="swap-horizontal" size={14} color="#3730A3" />
                      <Text style={[styles.ctrlBtnText, { color: '#3730A3' }]}>
                        สลับบทบาท
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.ctrlBtn, { backgroundColor: '#FFFBEB' }]}
                      onPress={() => openActionModal(item, 'warn')}
                    >
                      <Ionicons
                        name="notifications-outline"
                        size={14}
                        color="#B45309"
                      />
                      <Text style={[styles.ctrlBtnText, { color: '#B45309' }]}>
                        ส่งเตือน
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.ctrlBtn,
                        { backgroundColor: isBanned ? '#E8F5E9' : '#FDECEA' },
                      ]}
                      onPress={() =>
                        isBanned
                          ? handleUnban(item)
                          : openActionModal(item, 'ban')
                      }
                    >
                      <Ionicons
                        name={isBanned ? 'checkmark-circle' : 'ban'}
                        size={14}
                        color={isBanned ? '#2E7D32' : '#D32F2F'}
                      />
                      <Text
                        style={[
                          styles.ctrlBtnText,
                          { color: isBanned ? '#2E7D32' : '#D32F2F' },
                        ]}
                      >
                        {isBanned ? 'ปลดแบน' : 'แบน'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.ctrlBtn, { backgroundColor: '#F3F4F6' }]}
                      onPress={() => handleDeleteUserRecord(item)}
                    >
                      <Ionicons name="trash-outline" size={14} color="#4B5563" />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={50} color="#CCCCCC" />
              <Text style={styles.emptyText}>ไม่พบรายชื่อผู้ใช้งาน</Text>
            </View>
          }
        />
      )}

      <Modal
        visible={manageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setManageModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.modalHeaderBanner,
                {
                  backgroundColor:
                    modalActionMode === 'ban' ? '#FDECEA' : '#FFFBEB',
                },
              ]}
            >
              <Ionicons
                name="warning"
                size={22}
                color={modalActionMode === 'ban' ? '#D32F2F' : '#B45309'}
              />
              <Text
                style={[
                  styles.modalHeaderTitle,
                  {
                    color: modalActionMode === 'ban' ? '#D32F2F' : '#B45309',
                  },
                ]}
              >
                {modalActionMode === 'ban'
                  ? 'ยืนยันการแบนและส่งคำเตือน'
                  : 'ส่งข้อความเตือนถึงผู้ใช้งาน'}
              </Text>
            </View>

            <Text style={styles.modalDesc}>
              ถึงบัญชี:{' '}
              <Text style={{ fontWeight: '800', color: '#222222' }}>
                {selectedUser?.email}
              </Text>
            </Text>

            {WARNING_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.presetRow,
                  messageText === preset && styles.presetRowActive,
                ]}
                onPress={() => setMessageText(preset)}
              >
                <Ionicons
                  name={
                    messageText === preset
                      ? 'radio-button-on'
                      : 'radio-button-off'
                  }
                  size={16}
                  color="#D32F2F"
                />
                <Text style={styles.presetLabel}>{preset}</Text>
              </TouchableOpacity>
            ))}

            <TextInput
              style={styles.modalInput}
              placeholder="พิมพ์ข้อความเตือนเพิ่มเติม..."
              placeholderTextColor="#999999"
              value={messageText}
              onChangeText={setMessageText}
            />

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setManageModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>ยกเลิก</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  {
                    backgroundColor:
                      modalActionMode === 'ban' ? '#D32F2F' : '#D97706',
                  },
                ]}
                onPress={handleConfirmAction}
              >
                <Text style={styles.confirmBtnText}>
                  {modalActionMode === 'ban' ? 'ยืนยันแบนทันที' : 'ส่งคำเตือน'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    backgroundColor: '#0F146D',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 12, color: '#D0D5FF', marginTop: 2 },
  logoutHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D32F2F',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  logoutHeaderText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  statsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderTopWidth: 3,
    elevation: 2,
  },
  statCount: { fontSize: 18, fontWeight: '900' },
  statTitle: { fontSize: 11, fontWeight: '700', color: '#555555', marginTop: 2 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 10,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E5F0',
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 13, color: '#222222' },
  filterTabs: {
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 6,
  },
  filterTab: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE0EC',
  },
  filterTabActive: { backgroundColor: '#0F146D', borderColor: '#0F146D' },
  filterTabText: { fontSize: 11, fontWeight: '700', color: '#555555' },
  filterTabTextActive: { color: '#FFFFFF' },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 24 },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 13,
    marginBottom: 10,
    elevation: 2,
  },
  userCardBanned: {
    borderWidth: 1,
    borderColor: '#FFCDD2',
    backgroundColor: '#FFFBFB',
  },
  userTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  userInfo: { flex: 1, marginRight: 8 },
  nameWithStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  onlineDot: { width: 9, height: 9, borderRadius: 5 },
  userName: { fontSize: 15, fontWeight: '800', color: '#222222' },
  userEmail: { fontSize: 12, color: '#666666', marginTop: 2 },
  presenceText: { fontSize: 11, color: '#666666', marginTop: 3 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  roleBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDECEA',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
    gap: 6,
  },
  warningText: { flex: 1, fontSize: 11, fontWeight: '600', color: '#B71C1C' },
  adminControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 6,
  },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    gap: 4,
  },
  ctrlBtnText: { fontSize: 11, fontWeight: '700' },
  emptyState: { alignItems: 'center', paddingVertical: 50 },
  emptyText: { fontSize: 14, color: '#777777', marginTop: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18 },
  modalHeaderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    gap: 8,
    marginBottom: 10,
  },
  modalHeaderTitle: { fontSize: 15, fontWeight: '800' },
  modalDesc: { fontSize: 13, color: '#555555', marginBottom: 10 },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 6,
    gap: 8,
  },
  presetRowActive: { borderColor: '#D32F2F', backgroundColor: '#FFF8F8' },
  presetLabel: { fontSize: 12, color: '#333333', flex: 1 },
  modalInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 13,
    color: '#222222',
    marginTop: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 16,
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: '#555555' },
  confirmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  confirmBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});