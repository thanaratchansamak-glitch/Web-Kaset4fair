import React, { useState, useEffect } from 'react';
import {
  Lock, LogOut, Plus, Edit, Trash2, Save, X, Eye, RefreshCw,
  Calendar, MapPin, Clock, LayoutGrid, Store, BarChart3, ArrowLeft, CheckCircle2, AlertCircle,
  Upload, Image as ImageIcon
} from 'lucide-react';

const API_BASE = '/kasetfair/api';

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('kaset_admin_token') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Tabs: 'exhibitions' | 'stalls' | 'stats'
  const [activeTab, setActiveTab] = useState('exhibitions');

  // Exhibitions state
  const [exhibitions, setExhibitions] = useState([]);
  const [loadingExhibitions, setLoadingExhibitions] = useState(false);
  const [editingExhibition, setEditingExhibition] = useState(null); // null = modal closed, {} = creating or editing
  const [exhibitionForm, setExhibitionForm] = useState({
    title_th: '',
    title_en: '',
    image_url: '/events/exhibition-1.jpg',
    icon: 'Sprout',
    location_info_th: '',
    time_info_th: '',
    description_th: '',
    sort_order: 1
  });

  // Stalls state
  const [stalls, setStalls] = useState([]);
  const [loadingStalls, setLoadingStalls] = useState(false);
  const [editingStall, setEditingStall] = useState(null);
  const [stallForm, setStallForm] = useState({
    name: '',
    zone: 'โซน A (อาหารและเครื่องดื่ม)',
    category: 'อาหาร',
    description: '',
    contact: ''
  });

  // Stats state
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Status notification
  const [toast, setToast] = useState({ show: false, msg: '', type: 'success' });
  const showToast = (msg, type = 'success') => {
    setToast({ show: true, msg, type });
    setTimeout(() => setToast({ show: false, msg: '', type: 'success' }), 4000);
  };

  // Check token on mount
  useEffect(() => {
    if (token) {
      verifyToken(token);
    }
  }, [token]);

  const verifyToken = async (tok) => {
    try {
      const res = await fetch(`${API_BASE}/admin/verify`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      if (!res.ok) {
        logout();
      } else {
        loadData(activeTab);
      }
    } catch {
      // offline or error
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      } else {
        localStorage.setItem('kaset_admin_token', data.token);
        setToken(data.token);
        showToast('เข้าสู่ระบบสำเร็จ ยินดีต้อนรับครับ');
      }
    } catch {
      setLoginError('ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logout = () => {
    if (token) {
      fetch(`${API_BASE}/admin/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }).catch(() => {});
    }
    localStorage.removeItem('kaset_admin_token');
    setToken('');
    setStats(null);
    setExhibitions([]);
    setStalls([]);
  };

  const loadData = (tab) => {
    if (tab === 'exhibitions') fetchExhibitions();
    if (tab === 'stalls') fetchStalls();
    if (tab === 'stats') fetchStats();
  };

  useEffect(() => {
    if (token) {
      loadData(activeTab);
    }
  }, [activeTab, token]);

  // EXHIBITIONS CRUD
  const fetchExhibitions = async () => {
    setLoadingExhibitions(true);
    try {
      const res = await fetch(`${API_BASE}/exhibitions`);
      if (res.ok) {
        const data = await res.json();
        setExhibitions(data);
      }
    } catch (err) {
      showToast('ดึงข้อมูลกิจกรรมไม่สำเร็จ: ' + err.message, 'error');
    } finally {
      setLoadingExhibitions(false);
    }
  };

  const openNewExhibitionModal = () => {
    setExhibitionForm({
      title_th: '',
      title_en: '',
      image_url: '/events/exhibition-1.jpg',
      icon: 'Sprout',
      location_info_th: 'เวทีกลาง ลานอเนกประสงค์ มก. ฉกส.',
      time_info_th: '27 พ.ย. - 5 ธ.ค. 2569',
      description_th: '',
      sort_order: exhibitions.length + 1
    });
    setEditingExhibition({ isNew: true });
  };

  const openEditExhibitionModal = (item) => {
    setExhibitionForm({
      title_th: item.title_th || '',
      title_en: item.title_en || '',
      image_url: item.image_url || '/events/exhibition-1.jpg',
      icon: item.icon || 'Sprout',
      location_info_th: item.location_info_th || '',
      time_info_th: item.time_info_th || '',
      description_th: item.description_th || '',
      sort_order: item.sort_order || 1
    });
    setEditingExhibition(item);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('กรุณาเลือกไฟล์รูปภาพเท่านั้น (.jpg, .png, .webp)', 'error');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showToast('ขนาดไฟล์รูปภาพต้องไม่เกิน 15 MB', 'error');
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = reader.result;
        const res = await fetch(`${API_BASE}/admin/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            filename: file.name,
            base64
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'อัปโหลดรูปภาพไม่สำเร็จ');

        setExhibitionForm((prev) => ({
          ...prev,
          image_url: data.url
        }));
        showToast('อัปโหลดรูปภาพสำเร็จแล้ว!');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setIsUploading(false);
      }
    };
    reader.onerror = () => {
      setIsUploading(false);
      showToast('เกิดข้อผิดพลาดในการอ่านไฟล์รูปภาพ', 'error');
    };
    reader.readAsDataURL(file);
  };

  const saveExhibition = async (e) => {
    e.preventDefault();
    const isNew = editingExhibition?.isNew;
    const url = isNew ? `${API_BASE}/exhibitions` : `${API_BASE}/exhibitions/${editingExhibition.id}`;
    const method = isNew ? 'POST' : 'PUT';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(exhibitionForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');

      showToast(isNew ? 'เพิ่มกิจกรรมเรียบร้อยแล้ว' : 'แก้ไขข้อมูลกิจกรรมเรียบร้อยแล้ว');
      setEditingExhibition(null);
      fetchExhibitions();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteExhibition = async (id, title) => {
    if (!window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบกิจกรรม "${title}" ?`)) return;
    try {
      const res = await fetch(`${API_BASE}/exhibitions/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('ลบไม่สำเร็จ');
      showToast('ลบกิจกรรมเรียบร้อยแล้ว');
      fetchExhibitions();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // STALLS CRUD
  const fetchStalls = async () => {
    setLoadingStalls(true);
    try {
      const res = await fetch(`${API_BASE}/stalls`);
      if (res.ok) {
        const data = await res.json();
        setStalls(data);
      }
    } catch (err) {
      showToast('ดึงข้อมูลร้านค้าไม่สำเร็จ', 'error');
    } finally {
      setLoadingStalls(false);
    }
  };

  const openNewStallModal = () => {
    setStallForm({
      name: '',
      zone: 'โซนนิสิต',
      category: 'อาหาร/เครื่องดื่ม',
      description: '',
      contact: 'โซนนิสิต มก.ฉกส.',
      image: '/shops/student-01.jpg'
    });
    setEditingStall({ isNew: true });
  };

  const openEditStallModal = (item) => {
    setStallForm({
      name: item.name || '',
      zone: item.zone || 'โซนนิสิต',
      category: item.category || 'อาหาร/เครื่องดื่ม',
      description: item.description || '',
      contact: item.contact || '',
      image: item.image || '/shops/student-01.jpg'
    });
    setEditingStall(item);
  };

  const saveStall = async (e) => {
    e.preventDefault();
    const isNew = editingStall?.isNew;
    const url = isNew ? `${API_BASE}/stalls` : `${API_BASE}/stalls/${editingStall.id}`;
    const method = isNew ? 'POST' : 'PUT';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(stallForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');

      showToast(isNew ? 'เพิ่มร้านค้าเรียบร้อยแล้ว' : 'แก้ไขร้านค้าเรียบร้อยแล้ว');
      setEditingStall(null);
      fetchStalls();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteStall = async (id, name) => {
    if (!window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบร้านค้า "${name}" ?`)) return;
    try {
      const res = await fetch(`${API_BASE}/stalls/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('ลบไม่สำเร็จ');
      showToast('ลบร้านค้าเรียบร้อยแล้ว');
      fetchStalls();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // STATS
  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const res = await fetch(`${API_BASE}/stats`);
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {
      showToast('ดึงข้อมูลสถิติไม่สำเร็จ', 'error');
    } finally {
      setLoadingStats(false);
    }
  };

  // If NOT logged in, show Login Form
  if (!token) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #072a1e 0%, #0d4a36 50%, #156247 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        fontFamily: "'Prompt', sans-serif"
      }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.98)',
          borderRadius: '24px',
          boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
          maxWidth: '420px',
          width: '100%',
          padding: '40px 32px',
          textAlign: 'center'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            background: '#e8f5e9',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            color: '#166534'
          }}>
            <Lock size={32} />
          </div>

          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#166534', margin: '0 0 8px' }}>
            ระบบจัดการหลังบ้าน
          </h2>
          <p style={{ fontSize: '14px', color: '#666', margin: '0 0 24px' }}>
            เกษตรแฟร์ นนทรีอีสาน ครั้งที่ 20 (KU CSC)
          </p>

          {loginError && (
            <div style={{
              background: '#fee2e2',
              color: '#991b1b',
              padding: '10px 14px',
              borderRadius: '10px',
              fontSize: '13px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={16} />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                ชื่อผู้ใช้งาน (Username)
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอก Username"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1.5px solid #d1d5db',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                รหัสผ่าน (Password)
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอก Password"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1.5px solid #d1d5db',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              style={{
                background: '#166534',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '13px',
                fontSize: '15px',
                fontWeight: '600',
                cursor: isLoggingIn ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s',
                marginTop: '8px'
              }}
            >
              {isLoggingIn ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
            <a
              href="/kasetfair/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                color: '#15803d',
                textDecoration: 'none',
                fontWeight: '500'
              }}
            >
              <ArrowLeft size={14} /> กลับสู่หน้าหลัก
            </a>
          </div>
        </div>
      </div>
    );
  }

  // LOGGED IN DASHBOARD
  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: "'Prompt', sans-serif" }}>
      {/* Toast Notification */}
      {toast.show && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 9999,
          background: toast.type === 'error' ? '#ef4444' : '#15803d',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '12px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '14px',
          fontWeight: '500'
        }}>
          {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Navbar */}
      <header style={{
        background: '#14532d',
        color: '#fff',
        padding: '14px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: '#22c55e', padding: '6px', borderRadius: '8px', display: 'flex' }}>
            <LayoutGrid size={20} color="#fff" />
          </div>
          <div>
            <h1 style={{ fontSize: '17px', fontWeight: '700', margin: 0 }}>ระบบจัดการหลังบ้าน (Admin CRUD)</h1>
            <p style={{ fontSize: '11px', color: '#bbf7d0', margin: 0 }}>เกษตรแฟร์ นนทรีอีสาน ครั้งที่ 20</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <a
            href="/kasetfair/"
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(255,255,255,0.15)',
              color: '#fff',
              textDecoration: 'none',
              padding: '8px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '500'
            }}
          >
            <Eye size={15} /> ดูหน้าเว็บจริง
          </a>
          <button
            onClick={logout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: '#dc2626',
              color: '#fff',
              border: 'none',
              padding: '8px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '500',
              cursor: 'pointer'
            }}
          >
            <LogOut size={15} /> ออกจากระบบ
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px' }}>
        {/* Navigation Tabs */}
        <div style={{
          display: 'flex',
          gap: '10px',
          borderBottom: '2px solid #e2e8f0',
          marginBottom: '24px',
          paddingBottom: '2px'
        }}>
          <button
            onClick={() => setActiveTab('exhibitions')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'exhibitions' ? '700' : '500',
              color: activeTab === 'exhibitions' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'exhibitions' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Calendar size={18} /> นิทรรศการ & การประกวด ({exhibitions.length})
          </button>

          <button
            onClick={() => setActiveTab('stalls')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'stalls' ? '700' : '500',
              color: activeTab === 'stalls' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'stalls' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Store size={18} /> ร้านค้า & บูธ ({stalls.length})
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'stats' ? '700' : '500',
              color: activeTab === 'stats' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'stats' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <BarChart3 size={18} /> สถิติผู้เข้าชม
          </button>
        </div>

        {/* TAB 1: EXHIBITIONS */}
        {activeTab === 'exhibitions' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                  รายการนิทรรศการและการประกวดแข่งขัน
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  ข้อมูลในส่วนนี้จะเชื่อมโยงไปแสดงผลบนการ์ดกิจกรรมในหน้าแรกและหน้ากิจกรรมทันที
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={fetchExhibitions}
                  style={{
                    background: '#e2e8f0',
                    color: '#334155',
                    border: 'none',
                    padding: '9px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <RefreshCw size={15} /> รีเฟรช
                </button>
                <button
                  onClick={openNewExhibitionModal}
                  style={{
                    background: '#15803d',
                    color: '#fff',
                    border: 'none',
                    padding: '9px 16px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Plus size={16} /> เพิ่มกิจกรรมใหม่
                </button>
              </div>
            </div>

            {loadingExhibitions ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>กำลังโหลดข้อมูล...</div>
            ) : exhibitions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 0', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                ยังไม่มีข้อมูลกิจกรรม
              </div>
            ) : (
              <div style={{
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                      <th style={{ padding: '12px 16px', width: '60px' }}>ลำดับ</th>
                      <th style={{ padding: '12px 16px', width: '90px' }}>รูปภาพ</th>
                      <th style={{ padding: '12px 16px' }}>ชื่อกิจกรรม</th>
                      <th style={{ padding: '12px 16px', width: '180px' }}>วันและเวลา</th>
                      <th style={{ padding: '12px 16px', width: '180px' }}>สถานที่</th>
                      <th style={{ padding: '12px 16px', width: '130px', textAlign: 'center' }}>จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exhibitions.map((item, index) => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '14px 16px', fontWeight: '600', color: '#64748b' }}>
                          {item.sort_order || index + 1}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <img
                            src={item.image_url ? `/kasetfair${item.image_url.startsWith('/') ? '' : '/'}${item.image_url}` : '/kasetfair/events/exhibition-1.jpg'}
                            alt=""
                            style={{
                              width: '54px',
                              height: '75px',
                              objectFit: 'cover',
                              borderRadius: '6px',
                              border: '1px solid #e2e8f0'
                            }}
                            onError={(e) => { e.target.src = '/kasetfair/events/exhibition-1.jpg'; }}
                          />
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '14px' }}>
                            {item.title_th}
                          </div>
                          {item.title_en && (
                            <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>
                              {item.title_en}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px', color: '#475569' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Clock size={14} color="#15803d" />
                            <span>{item.time_info_th || '-'}</span>
                          </div>
                        </td>
                        <td style={{ padding: '14px 16px', color: '#475569' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <MapPin size={14} color="#ea580c" />
                            <span style={{
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}>
                              {item.location_info_th || '-'}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
                            <button
                              onClick={() => openEditExhibitionModal(item)}
                              title="แก้ไข"
                              style={{
                                background: '#f0fdf4',
                                color: '#166534',
                                border: '1px solid #bbf7d0',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '12px',
                                fontWeight: '600'
                              }}
                            >
                              <Edit size={14} /> แก้ไข
                            </button>
                            <button
                              onClick={() => deleteExhibition(item.id, item.title_th)}
                              title="ลบ"
                              style={{
                                background: '#fef2f2',
                                color: '#991b1b',
                                border: '1px solid #fecaca',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '12px',
                                fontWeight: '600'
                              }}
                            >
                              <Trash2 size={14} /> ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STALLS */}
        {activeTab === 'stalls' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                  จัดการร้านค้าและบูธจำหน่ายสินค้า
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  เพิ่ม แก้ไข หรือลบข้อมูลร้านค้าในแต่ละโซน
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={fetchStalls}
                  style={{
                    background: '#e2e8f0',
                    color: '#334155',
                    border: 'none',
                    padding: '9px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <RefreshCw size={15} /> รีเฟรช
                </button>
                <button
                  onClick={openNewStallModal}
                  style={{
                    background: '#15803d',
                    color: '#fff',
                    border: 'none',
                    padding: '9px 16px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Plus size={16} /> เพิ่มร้านค้า
                </button>
              </div>
            </div>

            {loadingStalls ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>กำลังโหลดข้อมูล...</div>
            ) : stalls.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 0', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                ยังไม่มีข้อมูลร้านค้า
              </div>
            ) : (
              <div style={{
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                      <th style={{ padding: '12px 16px', width: '50px' }}>ID</th>
                      <th style={{ padding: '12px 16px', width: '70px' }}>รูปภาพ</th>
                      <th style={{ padding: '12px 16px' }}>ชื่อร้านค้า</th>
                      <th style={{ padding: '12px 16px', width: '180px' }}>โซน</th>
                      <th style={{ padding: '12px 16px', width: '130px' }}>ประเภท</th>
                      <th style={{ padding: '12px 16px', width: '140px' }}>สถานที่/ติดต่อ</th>
                      <th style={{ padding: '12px 16px', width: '130px', textAlign: 'center' }}>จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stalls.map((item) => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '12px 16px', fontWeight: '600', color: '#64748b' }}>{item.id}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <img
                            src={item.image ? (item.image.startsWith('http') ? item.image : `/kasetfair${item.image.startsWith('/') ? '' : '/'}${item.image}`) : '/kasetfair/shops/student-01.jpg'}
                            alt=""
                            style={{
                              width: '48px',
                              height: '48px',
                              objectFit: 'cover',
                              borderRadius: '8px',
                              border: '1px solid #e2e8f0'
                            }}
                            onError={(e) => { e.target.src = '/kasetfair/shops/student-01.jpg'; }}
                          />
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ fontWeight: '600', color: '#1e293b' }}>{item.name}</div>
                          {item.description && (
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{item.description}</div>
                          )}
                        </td>
                        <td style={{ padding: '12px 16px', color: '#334155' }}>{item.zone}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{
                            background: '#e0f2fe',
                            color: '#0369a1',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '600'
                          }}>
                            {item.category || 'ทั่วไป'}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', color: '#475569' }}>{item.contact || '-'}</td>
                        <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
                            <button
                              onClick={() => openEditStallModal(item)}
                              style={{
                                background: '#f0fdf4',
                                color: '#166534',
                                border: '1px solid #bbf7d0',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: '600'
                              }}
                            >
                              <Edit size={14} />
                            </button>
                            <button
                              onClick={() => deleteStall(item.id, item.name)}
                              style={{
                                background: '#fef2f2',
                                color: '#991b1b',
                                border: '1px solid #fecaca',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: '600'
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STATS */}
        {activeTab === 'stats' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                  สถิติการเข้าชมเว็บไซต์งานเกษตรแฟร์
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  ข้อมูลการเข้าชมจริงจากผู้ใช้งาน (นับผู้เข้าชมแบบไม่ซ้ำ IP ต่อวัน)
                </p>
              </div>
              <button
                onClick={fetchStats}
                style={{
                  background: '#15803d',
                  color: '#fff',
                  border: 'none',
                  padding: '9px 16px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <RefreshCw size={15} /> รีเฟรชข้อมูล
              </button>
            </div>

            {loadingStats ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>กำลังโหลดสถิติ...</div>
            ) : !stats ? (
              <div style={{ textAlign: 'center', padding: '60px 0' }}>ไม่พบข้อมูลสถิติ</div>
            ) : (
              <div>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '16px',
                  marginBottom: '24px'
                }}>
                  <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                    <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>ผู้เข้าชมวันนี้ (Unique Visitors)</div>
                    <div style={{ fontSize: '28px', fontWeight: '700', color: '#15803d', marginTop: '6px' }}>
                      {stats.visitors?.today?.toLocaleString() || 0} <span style={{ fontSize: '14px', fontWeight: '400', color: '#64748b' }}>คน</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                      การเปิดหน้าทั้งหมด: {stats.visitors?.today_pageviews?.toLocaleString() || 0} ครั้ง
                    </div>
                  </div>

                  <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                    <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>ยอดผู้เข้าชมสะสมรวม (Total)</div>
                    <div style={{ fontSize: '28px', fontWeight: '700', color: '#0369a1', marginTop: '6px' }}>
                      {stats.visitors?.total?.toLocaleString() || 0} <span style={{ fontSize: '14px', fontWeight: '400', color: '#64748b' }}>คน</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                      การเปิดหน้าทั้งหมด: {stats.visitors?.total_pageviews?.toLocaleString() || 0} ครั้ง
                    </div>
                  </div>

                  <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                    <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>กิจกรรม / นิทรรศการ</div>
                    <div style={{ fontSize: '28px', fontWeight: '700', color: '#b45309', marginTop: '6px' }}>
                      {exhibitions.length} <span style={{ fontSize: '14px', fontWeight: '400', color: '#64748b' }}>รายการ</span>
                    </div>
                  </div>

                  <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                    <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>ร้านค้าที่ลงทะเบียน</div>
                    <div style={{ fontSize: '28px', fontWeight: '700', color: '#7e22ce', marginTop: '6px' }}>
                      {stats.stalls || stalls.length} <span style={{ fontSize: '14px', fontWeight: '400', color: '#64748b' }}>ร้าน</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL: ADD / EDIT EXHIBITION */}
      {editingExhibition && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.6)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '16px',
            maxWidth: '650px',
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '24px 28px',
            boxShadow: '0 25px 50px rgba(0,0,0,0.25)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#166534', margin: 0 }}>
                {editingExhibition.isNew ? 'เพิ่มกิจกรรม / การประกวดใหม่' : 'แก้ไขข้อมูลกิจกรรม'}
              </h3>
              <button
                onClick={() => setEditingExhibition(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveExhibition} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  ชื่อกิจกรรม (ภาษาไทย) *
                </label>
                <input
                  type="text"
                  required
                  value={exhibitionForm.title_th}
                  onChange={(e) => setExhibitionForm({ ...exhibitionForm, title_th: e.target.value })}
                  placeholder="เช่น การประกวดมันสำปะหลัง ครั้งที่ 5"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  ชื่อกิจกรรม (ภาษาอังกฤษ)
                </label>
                <input
                  type="text"
                  value={exhibitionForm.title_en}
                  onChange={(e) => setExhibitionForm({ ...exhibitionForm, title_en: e.target.value })}
                  placeholder="e.g. 5th Cassava Contest"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>

              {/* Photo Upload & Preview Section */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px dashed #cbd5e1',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#166534', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={16} /> ภาพโปสเตอร์กิจกรรม
                  </label>
                  <label style={{
                    background: isUploading ? '#94a3b8' : '#15803d',
                    color: '#fff',
                    padding: '7px 14px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: isUploading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <Upload size={14} />
                    <span>{isUploading ? 'กำลังอัปโหลด...' : 'เลือกรูปภาพจากเครื่อง'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUploading}
                      onChange={handleFileUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  {/* Image Preview Box */}
                  <div style={{
                    width: '80px',
                    height: '110px',
                    background: '#e2e8f0',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid #cbd5e1',
                    flexShrink: 0
                  }}>
                    {exhibitionForm.image_url ? (
                      <img
                        src={exhibitionForm.image_url.startsWith('http') ? exhibitionForm.image_url : `/kasetfair${exhibitionForm.image_url.startsWith('/') ? '' : '/'}${exhibitionForm.image_url}`}
                        alt="Preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => { e.target.src = '/kasetfair/events/exhibition-1.jpg'; }}
                      />
                    ) : (
                      <ImageIcon size={28} color="#94a3b8" />
                    )}
                  </div>

                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#64748b', marginBottom: '4px' }}>
                      URL หรือ เส้นทางไฟล์ (สามารถอัปโหลดด้วยปุ่มด้านบน หรือวางลิงก์รูปภาพโดยตรง)
                    </label>
                    <input
                      type="text"
                      required
                      value={exhibitionForm.image_url}
                      onChange={(e) => setExhibitionForm({ ...exhibitionForm, image_url: e.target.value })}
                      placeholder="/uploads/event-xxx.jpg หรือ https://..."
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                    <p style={{ fontSize: '11px', color: '#94a3b8', margin: '4px 0 0' }}>
                      * เมื่อกดเลือกรูปจากเครื่อง ระบบจะอัปโหลดและสร้าง URL ให้อัตโนมัติทันที
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  ลำดับการแสดงผล (Sort Order)
                </label>
                <input
                  type="number"
                  value={exhibitionForm.sort_order}
                  onChange={(e) => setExhibitionForm({ ...exhibitionForm, sort_order: Number(e.target.value) })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                    วันและเวลา
                  </label>
                  <input
                    type="text"
                    value={exhibitionForm.time_info_th}
                    onChange={(e) => setExhibitionForm({ ...exhibitionForm, time_info_th: e.target.value })}
                    placeholder="เช่น 29 พฤศจิกายน 2569 เวลา 13.00 น."
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                    สถานที่จัด
                  </label>
                  <input
                    type="text"
                    value={exhibitionForm.location_info_th}
                    onChange={(e) => setExhibitionForm({ ...exhibitionForm, location_info_th: e.target.value })}
                    placeholder="เช่น เวทีกลาง ลานอเนกประสงค์"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  รายละเอียดกิจกรรม (ข้อความเต็ม)
                </label>
                <textarea
                  rows={5}
                  value={exhibitionForm.description_th}
                  onChange={(e) => setExhibitionForm({ ...exhibitionForm, description_th: e.target.value })}
                  placeholder="ใส่รายละเอียด กำหนดการ รางวัล หรือเงื่อนไขการสมัคร..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '13px', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setEditingExhibition(null)}
                  style={{
                    background: '#f1f5f9',
                    color: '#475569',
                    border: 'none',
                    padding: '10px 18px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  style={{
                    background: '#15803d',
                    color: '#fff',
                    border: 'none',
                    padding: '10px 22px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Save size={16} /> บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT STALL */}
      {editingStall && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.6)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '16px',
            maxWidth: '520px',
            width: '100%',
            padding: '24px 28px',
            boxShadow: '0 25px 50px rgba(0,0,0,0.25)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#166534', margin: 0 }}>
                {editingStall.isNew ? 'เพิ่มร้านค้าใหม่' : 'แก้ไขข้อมูลร้านค้า'}
              </h3>
              <button
                onClick={() => setEditingStall(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveStall} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  ชื่อร้านค้า / ซุ้ม *
                </label>
                <input
                  type="text"
                  required
                  value={stallForm.name}
                  onChange={(e) => setStallForm({ ...stallForm, name: e.target.value })}
                  placeholder="เช่น ร้านไก่ย่างพังโคนขนานแท้"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  โซนที่ตั้ง *
                </label>
                <select
                  value={stallForm.zone}
                  onChange={(e) => setStallForm({ ...stallForm, zone: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                >
                  <option value="โซน A (อาหารและเครื่องดื่ม)">โซน A (อาหารและเครื่องดื่ม)</option>
                  <option value="โซน B (สินค้า OTOP & หัตถกรรม)">โซน B (สินค้า OTOP & หัตถกรรม)</option>
                  <option value="โซน C (นิทรรศการวิชาการ)">โซน C (นิทรรศการวิชาการ)</option>
                  <option value="โซนนิสิต (ร้านค้านิสิต)">โซนนิสิต (ร้านค้านิสิต)</option>
                  <option value="โซนพันธุ์ไม้และสัตว์เลี้ยง">โซนพันธุ์ไม้และสัตว์เลี้ยง</option>
                  <option value="ลานเครื่องเล่น / คาราวาน">ลานเครื่องเล่น / คาราวาน</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                    ประเภทสินค้า
                  </label>
                  <input
                    type="text"
                    value={stallForm.category}
                    onChange={(e) => setStallForm({ ...stallForm, category: e.target.value })}
                    placeholder="เช่น อาหาร, เครื่องดื่ม, สินค้าแปรรูป"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                    เบอร์ติดต่อ
                  </label>
                  <input
                    type="text"
                    value={stallForm.contact}
                    onChange={(e) => setStallForm({ ...stallForm, contact: e.target.value })}
                    placeholder="08X-XXX-XXXX"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              {/* Stall Photo Upload & Preview */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px dashed #cbd5e1',
                borderRadius: '12px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#166534', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={16} /> ภาพป้ายร้านค้า
                  </label>
                  <label style={{
                    background: isUploading ? '#94a3b8' : '#15803d',
                    color: '#fff',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: '600',
                    cursor: isUploading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <Upload size={14} />
                    <span>{isUploading ? 'กำลังอัปโหลด...' : 'เลือกรูปภาพ'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setIsUploading(true);
                        const reader = new FileReader();
                        reader.onload = async () => {
                          try {
                            const res = await fetch(`${API_BASE}/admin/upload`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                              body: JSON.stringify({ filename: file.name, base64: reader.result })
                            });
                            const data = await res.json();
                            if (!res.ok) throw new Error(data.error || 'อัปโหลดไม่สำเร็จ');
                            setStallForm(prev => ({ ...prev, image: data.url }));
                            showToast('อัปโหลดรูปภาพร้านค้าสำเร็จ!');
                          } catch (err) {
                            showToast(err.message, 'error');
                          } finally {
                            setIsUploading(false);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                  <div style={{
                    width: '60px',
                    height: '60px',
                    background: '#e2e8f0',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid #cbd5e1',
                    flexShrink: 0
                  }}>
                    {stallForm.image ? (
                      <img
                        src={stallForm.image.startsWith('http') ? stallForm.image : `/kasetfair${stallForm.image.startsWith('/') ? '' : '/'}${stallForm.image}`}
                        alt=""
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => { e.target.src = '/kasetfair/shops/student-01.jpg'; }}
                      />
                    ) : (
                      <ImageIcon size={22} color="#94a3b8" />
                    )}
                  </div>
                  <input
                    type="text"
                    value={stallForm.image || ''}
                    onChange={(e) => setStallForm({ ...stallForm, image: e.target.value })}
                    placeholder="/shops/student-01.jpg หรือ /uploads/..."
                    style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '13px' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  รายละเอียดสินค้าเพิ่มเติม
                </label>
                <textarea
                  rows={3}
                  value={stallForm.description}
                  onChange={(e) => setStallForm({ ...stallForm, description: e.target.value })}
                  placeholder="เช่น จำหน่ายไก่ย่างสูตรสมุนไพร ข้าวเหนียว ส้มตำ..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '13px', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setEditingStall(null)}
                  style={{
                    background: '#f1f5f9',
                    color: '#475569',
                    border: 'none',
                    padding: '10px 18px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  style={{
                    background: '#15803d',
                    color: '#fff',
                    border: 'none',
                    padding: '10px 22px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Save size={16} /> บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
