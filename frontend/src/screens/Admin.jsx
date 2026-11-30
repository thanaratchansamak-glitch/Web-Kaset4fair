import React, { useState, useEffect } from 'react';
import {
  Lock, LogOut, Plus, Edit, Trash2, Save, X, Eye, EyeOff, RefreshCw,
  Calendar, MapPin, Clock, LayoutGrid, Store, BarChart3, ArrowLeft, CheckCircle2, AlertCircle,
  Upload, Image as ImageIcon, Smartphone, Monitor, TrendingUp, Users, FileText, CheckCircle, Activity,
  ArrowUp, ArrowDown, PanelTop, ExternalLink
} from 'lucide-react';
import { MENU_ICONS, RenderMenuIcon } from '../data/menuIcons';

const API_BASE = '/kasetfair/api';

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('kaset_admin_token') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Tabs: 'dashboard' | 'exhibitions' | 'stalls' | 'stats'
  const [activeTab, setActiveTab] = useState('dashboard');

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
    tag: '',
    description: '',
    image: '/shops/student-01.jpg',
    zone: 'โซนนิสิต',
    category: 'อาหาร/เครื่องดื่ม',
    contact: 'โซนนิสิต มก.ฉกส.'
  });

  // Pages & Navigation Menus state
  const [pages, setPages] = useState([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [editingPage, setEditingPage] = useState(null);
  const [pageForm, setPageForm] = useState({
    menu_title: '',
    menu_subtitle: '',
    icon: 'FileText',
    is_visible: 1,
    content_title: '',
    image_url: '',
    description: '',
    time_info: '',
    location_info: '',
    external_url: '',
    external_label: ''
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
      }).catch(() => { });
    }
    localStorage.removeItem('kaset_admin_token');
    setToken('');
    setStats(null);
    setExhibitions([]);
    setStalls([]);
  };

  // Detailed visitors data
  const [visitorDetails, setVisitorDetails] = useState(null);

  const loadData = (tab) => {
    if (tab === 'dashboard') {
      fetchExhibitions();
      fetchStalls();
      fetchPages();
      fetchStats();
      fetchVisitorDetails();
    }
    if (tab === 'pages') fetchPages();
    if (tab === 'exhibitions') fetchExhibitions();
    if (tab === 'stalls') fetchStalls();
    if (tab === 'stats') {
      fetchStats();
      fetchVisitorDetails();
    }
  };

  const fetchVisitorDetails = async () => {
    try {
      const res = await fetch(`${API_BASE}/visitors?days=14`);
      if (res.ok) {
        const data = await res.json();
        setVisitorDetails(data);
      }
    } catch { }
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
      tag: 'โซนนิสิต · อาหาร/เครื่องดื่ม',
      description: '',
      image: '/shops/student-01.jpg',
      zone: 'โซนนิสิต',
      category: 'อาหาร/เครื่องดื่ม',
      contact: 'โซนนิสิต มก.ฉกส.'
    });
    setEditingStall({ isNew: true });
  };

  const openEditStallModal = (item) => {
    setStallForm({
      name: item.name || '',
      tag: item.tag || (item.zone && item.category ? `${item.zone} · ${item.category}` : (item.tag_th || item.category || 'โซนนิสิต')),
      description: item.description || '',
      image: item.image || '/shops/student-01.jpg',
      zone: item.zone || 'โซนนิสิต',
      category: item.category || 'อาหาร/เครื่องดื่ม',
      contact: item.contact || 'โซนนิสิต มก.ฉกส.'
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

  // PAGES & NAVIGATION MENUS CRUD
  const fetchPages = async () => {
    setLoadingPages(true);
    try {
      const res = await fetch(`${API_BASE}/pages`);
      if (res.ok) {
        const data = await res.json();
        setPages(data);
      }
    } catch (err) {
      showToast('ดึงข้อมูลเมนูและหน้าเว็บไม่สำเร็จ: ' + err.message, 'error');
    } finally {
      setLoadingPages(false);
    }
  };

  const openNewPageModal = () => {
    setPageForm({
      menu_title: '',
      menu_subtitle: 'กดเพื่อดูรายละเอียด',
      icon: 'Star',
      is_visible: 1,
      content_title: '',
      image_url: '',
      description: '',
      time_info: '',
      location_info: '',
      external_url: '',
      external_label: 'เปิดลิงก์เพิ่มเติม'
    });
    setEditingPage({ isNew: true, page_type: 'custom' });
  };

  const openEditPageModal = (item) => {
    setPageForm({
      menu_title: item.menu_title || '',
      menu_subtitle: item.menu_subtitle || '',
      icon: item.icon || 'FileText',
      is_visible: item.is_visible ?? 1,
      content_title: item.content_title || item.menu_title || '',
      image_url: item.image_url || '',
      description: item.description || '',
      time_info: item.time_info || '',
      location_info: item.location_info || '',
      external_url: item.external_url || '',
      external_label: item.external_label || ''
    });
    setEditingPage(item);
  };

  const savePage = async (e) => {
    e.preventDefault();
    const isNew = editingPage?.isNew;
    const url = isNew ? `${API_BASE}/pages` : `${API_BASE}/pages/${editingPage.id}`;
    const method = isNew ? 'POST' : 'PUT';

    const payload = {
      ...pageForm,
      content_title: pageForm.content_title?.trim() || pageForm.menu_title
    };

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกหน้าเว็บไม่สำเร็จ');

      showToast(isNew ? 'เพิ่มเมนูและหน้าเว็บใหม่เรียบร้อยแล้ว!' : 'อัปเดตเมนูและหน้าเว็บเรียบร้อยแล้ว!');
      setEditingPage(null);
      fetchPages();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const togglePageVisibility = async (item) => {
    if (item.page_type === 'builtin_home' && item.is_visible) {
      showToast('หน้าแรกเป็นหน้าหลักของเว็บไซต์ ไม่สามารถซ่อนได้ครับ', 'error');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/pages/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ is_visible: item.is_visible ? 0 : 1 })
      });
      if (!res.ok) throw new Error('เปลี่ยนสถานะไม่สำเร็จ');
      showToast(item.is_visible ? `ซ่อนเมนู "${item.menu_title}" แล้ว` : `แสดงเมนู "${item.menu_title}" แล้ว`);
      fetchPages();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const movePageOrder = async (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= pages.length) return;
    const reordered = [...pages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(newIndex, 0, moved);
    setPages(reordered);

    try {
      const res = await fetch(`${API_BASE}/pages/reorder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderIds: reordered.map((p) => p.id) })
      });
      if (res.ok) {
        const updated = await res.json();
        setPages(updated);
      }
    } catch {
      showToast('จัดเรียงลำดับไม่สำเร็จ', 'error');
      fetchPages();
    }
  };

  const deletePage = async (item) => {
    if (item.page_type && item.page_type.startsWith('builtin_')) {
      showToast('หน้าหลักของระบบลบถาวรไม่ได้ (กดปุ่มซ่อนเมนูแทนได้ครับ)', 'error');
      return;
    }
    if (!window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบหน้า "${item.menu_title}" ออกจากเว็บไซต์?`)) return;
    try {
      const res = await fetch(`${API_BASE}/pages/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ลบไม่สำเร็จ');
      showToast(`ลบหน้า "${item.menu_title}" เรียบร้อยแล้ว`);
      fetchPages();
    } catch (err) {
      showToast(err.message, 'error');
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
            <h1 style={{ fontSize: '17px', fontWeight: '700', margin: 0 }}>ระบบจัดการหลังบ้าน (Admin)</h1>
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
          paddingBottom: '2px',
          overflowX: 'auto'
        }}>
          <button
            onClick={() => setActiveTab('dashboard')}
            style={{
              padding: '10px 18px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'dashboard' ? '700' : '500',
              color: activeTab === 'dashboard' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'dashboard' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              whiteSpace: 'nowrap'
            }}
          >
            <LayoutGrid size={18} /> ภาพรวมระบบ (Dashboard)
          </button>

          <button
            onClick={() => setActiveTab('pages')}
            style={{
              padding: '10px 18px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'pages' ? '700' : '500',
              color: activeTab === 'pages' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'pages' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              whiteSpace: 'nowrap'
            }}
          >
            <PanelTop size={18} /> เมนู & หน้าเว็บ ({pages.length})
          </button>

          <button
            onClick={() => setActiveTab('exhibitions')}
            style={{
              padding: '10px 18px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'exhibitions' ? '700' : '500',
              color: activeTab === 'exhibitions' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'exhibitions' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              whiteSpace: 'nowrap'
            }}
          >
            <Calendar size={18} /> นิทรรศการ & การประกวด ({exhibitions.length})
          </button>

          <button
            onClick={() => setActiveTab('stalls')}
            style={{
              padding: '10px 18px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'stalls' ? '700' : '500',
              color: activeTab === 'stalls' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'stalls' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              whiteSpace: 'nowrap'
            }}
          >
            <Store size={18} /> ร้านค้า & บูธ ({stalls.length})
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            style={{
              padding: '10px 18px',
              border: 'none',
              background: 'none',
              fontSize: '15px',
              fontWeight: activeTab === 'stats' ? '700' : '500',
              color: activeTab === 'stats' ? '#15803d' : '#64748b',
              borderBottom: activeTab === 'stats' ? '3px solid #15803d' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              whiteSpace: 'nowrap'
            }}
          >
            <BarChart3 size={18} /> สถิติผู้เข้าชมเชิงลึก
          </button>
        </div>

        {/* TAB 0: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Header section with quick action */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#166534', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <LayoutGrid size={22} /> แผงควบคุมภาพรวม (Admin Dashboard)
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  ภาพรวมสถานะเว็บไซต์ กิจกรรม ร้านค้า และสรุปยอดผู้เข้าชมงานเกษตรแฟร์ นนทรีอีสาน ครั้งที่ 20
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => openNewPageModal()}
                  style={{
                    background: '#0f766e',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Plus size={15} /> เพิ่มหน้าเว็บ/เมนูใหม่
                </button>
                <button
                  onClick={() => openNewExhibitionModal()}
                  style={{
                    background: '#15803d',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Plus size={15} /> เพิ่มกิจกรรม
                </button>
                <button
                  onClick={() => openNewStallModal()}
                  style={{
                    background: '#047857',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Plus size={15} /> เพิ่มร้านค้า
                </button>
              </div>
            </div>

            {/* Quick KPI Stat Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '16px'
            }}>
              {/* Card 1: ผู้เข้าชมวันนี้ */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ผู้เข้าชมวันนี้</span>
                  <span style={{ background: '#dcfce7', color: '#15803d', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>วันนี้</span>
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#15803d', marginTop: '10px' }}>
                  {(stats?.visitors?.today ?? 0).toLocaleString()} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>คน</span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                  เปิดหน้าทั้งหมด: <strong style={{ color: '#0f172a' }}>{(stats?.visitors?.today_pageviews ?? 0).toLocaleString()}</strong> ครั้ง
                </div>
              </div>

              {/* Card 2: ยอดเข้าชมสะสมรวม */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ผู้เข้าชมสะสมทั้งหมด</span>
                  <span style={{ background: '#e0f2fe', color: '#0284c7', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>Total</span>
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#0284c7', marginTop: '10px' }}>
                  {(stats?.visitors?.total ?? 0).toLocaleString()} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>คน</span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                  เปิดดูสะสม: <strong style={{ color: '#0f172a' }}>{(stats?.visitors?.total_pageviews ?? 0).toLocaleString()}</strong> ครั้ง
                </div>
              </div>

              {/* Card 3: นิทรรศการและการประกวด */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>นิทรรศการ & การประกวด</span>
                  <span style={{ background: '#fef3c7', color: '#d97706', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>เผยแพร่</span>
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#d97706', marginTop: '10px' }}>
                  {exhibitions.length} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>รายการ</span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                  <button onClick={() => setActiveTab('exhibitions')} style={{ background: 'none', border: 'none', color: '#16a34a', cursor: 'pointer', padding: 0, fontWeight: '600' }}>
                    จัดการข้อมูล →
                  </button>
                </div>
              </div>

              {/* Card 4: ร้านค้าและบูธ */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ร้านค้า & บูธจำหน่าย</span>
                  <span style={{ background: '#f3e8ff', color: '#9333ea', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>ร้านค้านิสิต</span>
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#9333ea', marginTop: '10px' }}>
                  {stalls.length} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>ร้านค้า</span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                  <button onClick={() => setActiveTab('stalls')} style={{ background: 'none', border: 'none', color: '#9333ea', cursor: 'pointer', padding: 0, fontWeight: '600' }}>
                    จัดการข้อมูล →
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Previews Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
              {/* Recent Exhibitions */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={17} color="#15803d" /> รายการนิทรรศการล่าสุด
                  </h3>
                  <button onClick={() => setActiveTab('exhibitions')} style={{ background: 'none', border: 'none', color: '#15803d', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                    ดูทั้งหมด ({exhibitions.length})
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {exhibitions.slice(0, 4).map((ex) => (
                    <div key={ex.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px', borderRadius: '8px', background: '#f8fafc' }}>
                      <img
                        src={ex.image_url ? `/kasetfair${ex.image_url.startsWith('/') ? '' : '/'}${ex.image_url}` : '/kasetfair/events/exhibition-1.jpg'}
                        alt=""
                        style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e2e8f0' }}
                        onError={(e) => { e.target.src = '/kasetfair/events/exhibition-1.jpg'; }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ex.title_th}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {ex.time_info_th || 'ไม่ได้ระบุวันเวลา'}
                        </div>
                      </div>
                      <button
                        onClick={() => openEditExhibitionModal(ex)}
                        style={{ background: '#fff', border: '1px solid #cbd5e1', padding: '5px 8px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', color: '#15803d', fontWeight: '600' }}
                      >
                        แก้ไข
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Stalls */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Store size={17} color="#047857" /> ร้านค้านิสิตแนะนำล่าสุด
                  </h3>
                  <button onClick={() => setActiveTab('stalls')} style={{ background: 'none', border: 'none', color: '#047857', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                    ดูทั้งหมด ({stalls.length})
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {stalls.slice(0, 4).map((st) => (
                    <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px', borderRadius: '8px', background: '#f8fafc' }}>
                      <img
                        src={st.image ? `/kasetfair${st.image.startsWith('/') ? '' : '/'}${st.image}` : '/kasetfair/shops/student-01.jpg'}
                        alt=""
                        style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e2e8f0' }}
                        onError={(e) => { e.target.src = '/kasetfair/shops/student-01.jpg'; }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: '600', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {st.name}
                        </div>
                        <div style={{ fontSize: '11px', color: '#15803d', fontWeight: '500' }}>
                          {st.tag || st.category || 'โซนนิสิต'}
                        </div>
                      </div>
                      <button
                        onClick={() => openEditStallModal(st)}
                        style={{ background: '#fff', border: '1px solid #cbd5e1', padding: '5px 8px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', color: '#047857', fontWeight: '600' }}
                      >
                        แก้ไข
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 0.5: PAGES & NAVIGATION MENUS */}
        {activeTab === 'pages' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <PanelTop size={20} color="#15803d" /> จัดการแถบเมนู & หน้าเว็บทั้งหมด
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  แก้ไขชื่อเมนู เปลี่ยนไอคอนในมือถือ จัดเรียงลำดับ ซ่อน/แสดง หรือกดเพิ่มหน้าต่างใหม่ได้ทันที
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={fetchPages}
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
                  onClick={openNewPageModal}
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
                  <Plus size={16} /> เพิ่มหน้าเว็บ/เมนูใหม่
                </button>
              </div>
            </div>

            {loadingPages ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>กำลังโหลดรายการเมนู...</div>
            ) : (
              <div style={{
                background: '#fff',
                borderRadius: '14px',
                boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
                overflow: 'hidden',
                border: '1px solid #e2e8f0'
              }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                        <th style={{ padding: '12px 14px', width: '90px' }}>ลำดับ</th>
                        <th style={{ padding: '12px 14px', width: '64px' }}>ไอคอน</th>
                        <th style={{ padding: '12px 14px' }}>ชื่อบนแถบเมนู & คำอธิบายในมือถือ</th>
                        <th style={{ padding: '12px 14px', width: '150px' }}>ประเภทหน้า</th>
                        <th style={{ padding: '12px 14px', width: '110px', textAlign: 'center' }}>สถานะแสดงผล</th>
                        <th style={{ padding: '12px 14px', width: '190px', textAlign: 'right' }}>จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pages.map((p, idx) => {
                        const isBuiltin = p.page_type && p.page_type.startsWith('builtin_');
                        return (
                          <tr
                            key={p.id}
                            style={{
                              borderBottom: '1px solid #f1f5f9',
                              opacity: p.is_visible ? 1 : 0.55,
                              background: p.is_visible ? '#fff' : '#f8fafc'
                            }}
                          >
                            <td style={{ padding: '12px 14px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{ fontWeight: '700', color: '#64748b', width: '20px' }}>{idx + 1}</span>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePageOrder(idx, -1)}
                                  title="เลื่อนขึ้น"
                                  style={{
                                    background: '#f1f5f9',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '6px',
                                    padding: '4px',
                                    cursor: idx === 0 ? 'not-allowed' : 'pointer',
                                    opacity: idx === 0 ? 0.35 : 1,
                                    display: 'flex'
                                  }}
                                >
                                  <ArrowUp size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === pages.length - 1}
                                  onClick={() => movePageOrder(idx, 1)}
                                  title="เลื่อนลง"
                                  style={{
                                    background: '#f1f5f9',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '6px',
                                    padding: '4px',
                                    cursor: idx === pages.length - 1 ? 'not-allowed' : 'pointer',
                                    opacity: idx === pages.length - 1 ? 0.35 : 1,
                                    display: 'flex'
                                  }}
                                >
                                  <ArrowDown size={13} />
                                </button>
                              </div>
                            </td>

                            <td style={{ padding: '12px 14px' }}>
                              <div style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '10px',
                                background: '#ecfdf5',
                                color: '#15803d',
                                border: '1px solid #bbf7d0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                <RenderMenuIcon icon={p.icon} size={18} />
                              </div>
                            </td>

                            <td style={{ padding: '12px 14px' }}>
                              <div style={{ fontWeight: '700', fontSize: '14px', color: '#0f172a' }}>
                                {p.menu_title}
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                {p.menu_subtitle || '— ไม่มีคำอธิบายย่อย —'}
                              </div>
                            </td>

                            <td style={{ padding: '12px 14px' }}>
                              {isBuiltin ? (
                                <span style={{
                                  background: '#e0f2fe',
                                  color: '#0369a1',
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: '700'
                                }}>
                                  ระบบหลัก (แก้ชื่อ/ไอคอนได้)
                                </span>
                              ) : (
                                <span style={{
                                  background: '#dcfce7',
                                  color: '#15803d',
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: '700'
                                }}>
                                  หน้าเนื้อหา (แก้เนื้อหาได้เต็มรูปแบบ)
                                </span>
                              )}
                            </td>

                            <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() => togglePageVisibility(p)}
                                style={{
                                  background: p.is_visible ? '#dcfce7' : '#e2e8f0',
                                  color: p.is_visible ? '#166534' : '#475569',
                                  border: 'none',
                                  padding: '5px 10px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px'
                                }}
                              >
                                {p.is_visible ? <Eye size={13} /> : <EyeOff size={13} />}
                                {p.is_visible ? 'แสดงอยู่' : 'ซ่อนอยู่'}
                              </button>
                            </td>

                            <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => openEditPageModal(p)}
                                  style={{
                                    background: '#eff6ff',
                                    color: '#1d4ed8',
                                    border: '1px solid #bfdbfe',
                                    padding: '6px 12px',
                                    borderRadius: '8px',
                                    fontSize: '12px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px'
                                  }}
                                >
                                  <Edit size={13} /> แก้ไข
                                </button>
                                {!isBuiltin && (
                                  <button
                                    type="button"
                                    onClick={() => deletePage(p)}
                                    style={{
                                      background: '#fef2f2',
                                      color: '#dc2626',
                                      border: '1px solid #fecaca',
                                      padding: '6px 10px',
                                      borderRadius: '8px',
                                      fontSize: '12px',
                                      fontWeight: '600',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center'
                                    }}
                                    title="ลบหน้านี้"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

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
                      <th style={{ padding: '12px 16px', width: '50px' }}>ลำดับ</th>
                      <th style={{ padding: '12px 16px', width: '80px' }}>รูปภาพ</th>
                      <th style={{ padding: '12px 16px' }}>ชื่อกิจกรรม / นิทรรศการ</th>
                      <th style={{ padding: '12px 16px', width: '180px' }}>วันและเวลา</th>
                      <th style={{ padding: '12px 16px', width: '180px' }}>สถานที่จัด</th>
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
                        </td>
                        <td style={{ padding: '14px 16px', color: '#166534', fontSize: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Clock size={14} color="#15803d" />
                            <span>{item.time_info_th || '-'}</span>
                          </div>
                        </td>
                        <td style={{ padding: '14px 16px', color: '#475569', fontSize: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <MapPin size={14} color="#ea580c" />
                            <span>{item.location_info_th || '-'}</span>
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
                      <th style={{ padding: '12px 16px' }}>ชื่อร้านค้า & รายละเอียดสินค้า</th>
                      <th style={{ padding: '12px 16px', width: '220px' }}>ข้อความแนะนำ (สีเขียว)</th>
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
                          <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '14px' }}>{item.name}</div>
                          {item.description && (
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px', lineHeight: '1.4' }}>{item.description}</div>
                          )}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{
                            background: '#f0fdf4',
                            color: '#166534',
                            border: '1px solid #bbf7d0',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: '600',
                            display: 'inline-block'
                          }}>
                            {item.tag || (item.zone && item.category ? `${item.zone} · ${item.category}` : (item.category || item.zone || 'โซนนิสิต'))}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
                            <button
                              onClick={() => openEditStallModal(item)}
                              title="แก้ไข"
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
                              <Edit size={14} /> แก้ไข
                            </button>
                            <button
                              onClick={() => deleteStall(item.id, item.name)}
                              title="ลบ"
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

        {/* TAB 3: STATS */}
        {activeTab === 'stats' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#166534', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BarChart3 size={22} /> รายงานสถิติผู้เข้าชมเชิงลึก (Analytics)
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  วิเคราะห์จำนวนผู้เข้าชมรายวัน การเปิดดูหน้าเว็บ และสัดส่วนอุปกรณ์ (มือถือ vs คอมพิวเตอร์)
                </p>
              </div>
              <button
                onClick={() => { fetchStats(); fetchVisitorDetails(); }}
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {/* 1. สรุปตัวเลขสำคัญ (Metric Cards) */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '16px'
                }}>
                  <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ผู้เข้าชมวันนี้</span>
                      <Users size={16} color="#15803d" />
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: '#15803d', marginTop: '8px' }}>
                      {(stats.visitors?.today ?? 0).toLocaleString()} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>คน</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      เปิดหน้าวันนี้: <strong style={{ color: '#0f172a' }}>{(stats.visitors?.today_pageviews ?? 0).toLocaleString()}</strong> ครั้ง
                    </div>
                  </div>

                  <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ผู้เข้าชมเมื่อวาน</span>
                      <Clock size={16} color="#64748b" />
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: '#334155', marginTop: '8px' }}>
                      {(stats.visitors?.yesterday ?? 0).toLocaleString()} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>คน</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      เปิดหน้าเมื่อวาน: <strong style={{ color: '#0f172a' }}>{(stats.visitors?.yesterday_pageviews ?? 0).toLocaleString()}</strong> ครั้ง
                    </div>
                  </div>

                  <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ยอดผู้เข้าชมสะสม (Total)</span>
                      <TrendingUp size={16} color="#0284c7" />
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: '#0284c7', marginTop: '8px' }}>
                      {(stats.visitors?.total ?? 0).toLocaleString()} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>คน</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      เปิดหน้าสะสม: <strong style={{ color: '#0f172a' }}>{(stats.visitors?.total_pageviews ?? 0).toLocaleString()}</strong> ครั้ง
                    </div>
                  </div>

                  <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>เฉลี่ยเปิดดูต่อคน</span>
                      <Activity size={16} color="#7c3aed" />
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: '#7c3aed', marginTop: '8px' }}>
                      {stats.visitors?.total ? (stats.visitors.total_pageviews / stats.visitors.total).toFixed(1) : 0} <span style={{ fontSize: '14px', fontWeight: '500', color: '#64748b' }}>หน้า/คน</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                      อัตราการมีส่วนร่วมกับเนื้อหา
                    </div>
                  </div>
                </div>

                {/* 2. สัดส่วนอุปกรณ์และขนาดหน้าจอจริง (Device & Aspect Ratio Breakdown) */}
                <div style={{ background: '#fff', padding: '22px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#1e293b', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Monitor size={18} color="#15803d" /> สัดส่วนอุปกรณ์และสัดส่วนหน้าจอของผู้เข้าชมจริง (Real Screen & Aspect Ratio)
                    </h3>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 14px 0' }}>
                      คำนวณจากความละเอียดหน้าจอจริง (Screen Resolution) + สัดส่วนภาพ (เช่น 16:9, 9:16, 4:3) + ระบบสัมผัส (Touch Points)
                    </p>
                    {(() => {
                      const mob = stats.visitors?.devices?.mobile || 0;
                      const desk = stats.visitors?.devices?.desktop || 0;
                      const tab = stats.visitors?.devices?.tablet || 0;
                      const totalDev = mob + desk + tab;
                      const sum = Math.max(totalDev, 1);
                      const mobPct = totalDev ? Math.round((mob / sum) * 100) : 0;
                      const deskPct = totalDev ? Math.round((desk / sum) * 100) : 0;
                      const tabPct = totalDev ? Math.max(0, 100 - mobPct - deskPct) : 0;
                      return (
                        <div>
                          {/* Progress Bar */}
                          <div style={{ height: '16px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', display: 'flex', marginBottom: '16px' }}>
                            <div style={{ width: `${deskPct}%`, background: '#0284c7', transition: 'width 0.4s' }} title={`คอมพิวเตอร์ ${deskPct}%`} />
                            <div style={{ width: `${mobPct}%`, background: '#16a34a', transition: 'width 0.4s' }} title={`มือถือ ${mobPct}%`} />
                            <div style={{ width: `${tabPct}%`, background: '#f59e0b', transition: 'width 0.4s' }} title={`แท็บเล็ต/iPad ${tabPct}%`} />
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#0284c7' }} />
                              <span style={{ fontSize: '13px', color: '#334155' }}>คอมพิวเตอร์ / โน้ตบุ๊ก (16:9, 16:10): <strong>{desk} คน ({deskPct}%)</strong></span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#16a34a' }} />
                              <span style={{ fontSize: '13px', color: '#334155' }}>โทรศัพท์มือถือ (9:16, 9:20): <strong>{mob} คน ({mobPct}%)</strong></span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#f59e0b' }} />
                              <span style={{ fontSize: '13px', color: '#334155' }}>แท็บเล็ต / iPad (4:3, 3:4): <strong>{tab} คน ({tabPct}%)</strong></span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* แสดงรายการขนาดหน้าจอและสัดส่วนที่ตรวจพบจริง */}
                  {(stats.visitors?.screens && stats.visitors.screens.length > 0) && (
                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                      <div style={{ fontSize: '13px', fontWeight: '700', color: '#334155', marginBottom: '10px' }}>
                        📐 สัดส่วนหน้าจอและความละเอียดที่ตรวจพบจริง:
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                        {stats.visitors.screens.map((sc, i) => {
                          const badgeBg = sc.device === 'desktop' ? '#e0f2fe' : sc.device === 'tablet' ? '#fef3c7' : '#dcfce7';
                          const badgeColor = sc.device === 'desktop' ? '#0369a1' : sc.device === 'tablet' ? '#b45309' : '#15803d';
                          const devName = sc.device === 'desktop' ? 'PC' : sc.device === 'tablet' ? 'iPad/Tablet' : 'Mobile';
                          return (
                            <div key={i} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {sc.aspect_ratio}
                                </div>
                                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                                  ขนาดจอ: <strong>{sc.screen_res || '-'}</strong> px
                                </div>
                              </div>
                              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                <span style={{ background: badgeBg, color: badgeColor, fontSize: '10.5px', fontWeight: '700', padding: '2px 7px', borderRadius: '999px', display: 'inline-block' }}>
                                  {devName}
                                </span>
                                <div style={{ fontSize: '12px', fontWeight: '700', color: '#334155', marginTop: '3px' }}>
                                  {sc.count} คน
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. รายการผู้เข้าชมล่าสุดแบบเรียลไทม์ (ตรวจสัดส่วนจอรายคน) */}
                {visitorDetails?.recent_sessions && visitorDetails.recent_sessions.length > 0 && (
                  <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                        🔍 รายการอุปกรณ์ที่เข้ามาใช้งานล่าสุด (Live Device Inspector)
                      </h3>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        ไม่เก็บ IP ผู้ใช้ · วิเคราะห์จากขนาดและสัดส่วนจอจริง
                      </span>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                            <th style={{ padding: '10px 16px' }}>เวลาล่าสุด</th>
                            <th style={{ padding: '10px 16px' }}>รหัสเซสชัน</th>
                            <th style={{ padding: '10px 16px' }}>อุปกรณ์ที่คาดการณ์</th>
                            <th style={{ padding: '10px 16px' }}>สัดส่วนหน้าจอ (Aspect Ratio)</th>
                            <th style={{ padding: '10px 16px' }}>ความละเอียดจอ</th>
                            <th style={{ padding: '10px 16px', textAlign: 'right' }}>เปิดดู (หน้า)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visitorDetails.recent_sessions.map((s, idx) => {
                            const isDesk = s.device === 'desktop';
                            const isTab = s.device === 'tablet';
                            return (
                              <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '10px 16px', color: '#475569', fontSize: '12px' }}>
                                  {s.seen_at || s.day}
                                </td>
                                <td style={{ padding: '10px 16px', fontFamily: 'monospace', color: '#64748b', fontSize: '12px' }}>
                                  #{s.session_tag}
                                </td>
                                <td style={{ padding: '10px 16px' }}>
                                  <span style={{
                                    background: isDesk ? '#e0f2fe' : isTab ? '#fef3c7' : '#dcfce7',
                                    color: isDesk ? '#0369a1' : isTab ? '#b45309' : '#15803d',
                                    padding: '3px 9px',
                                    borderRadius: '999px',
                                    fontSize: '11.5px',
                                    fontWeight: '700'
                                  }}>
                                    {isDesk ? '💻 คอมพิวเตอร์ (PC)' : isTab ? '📱 แท็บเล็ต / iPad' : '📱 มือถือ (Mobile)'}
                                  </span>
                                </td>
                                <td style={{ padding: '10px 16px', fontWeight: '600', color: '#0f172a' }}>
                                  {s.aspect_ratio || 'รอรับค่าหน้าจอ...'}
                                </td>
                                <td style={{ padding: '10px 16px', color: '#475569' }}>
                                  {s.screen_res ? `${s.screen_res} px` : '—'}
                                </td>
                                <td style={{ padding: '10px 16px', textAlign: 'right', fontWeight: '700', color: '#15803d' }}>
                                  {s.pageviews} ครั้ง
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 4. ตารางประวัติสถิติย้อนหลังรายวัน (Daily Traffic History) */}
                <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                  <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                      ประวัติการเข้าชมเว็บไซต์ย้อนหลังรายวัน (Traffic Logs)
                    </h3>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      อิงตามเวลาจริงประเทศไทย (GMT+7)
                    </span>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                          <th style={{ padding: '12px 18px' }}>วันที่ (Date)</th>
                          <th style={{ padding: '12px 18px', textAlign: 'right' }}>ผู้เข้าชมไม่ซ้ำ (Unique)</th>
                          <th style={{ padding: '12px 18px', textAlign: 'right' }}>ยอดเปิดดูหน้า (Pageviews)</th>
                          <th style={{ padding: '12px 18px', textAlign: 'right' }}>💻 คอมพิวเตอร์</th>
                          <th style={{ padding: '12px 18px', textAlign: 'right' }}>📱 มือถือ</th>
                          <th style={{ padding: '12px 18px', textAlign: 'right' }}>📟 แท็บเล็ต/iPad</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(visitorDetails?.recent_table || visitorDetails?.daily || []).length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>
                              ยังไม่มีข้อมูลการเข้าชมย้อนหลัง
                            </td>
                          </tr>
                        ) : (
                          (visitorDetails?.recent_table || visitorDetails?.daily || []).map((row) => {
                            const todayBangkok = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
                            return (
                              <tr key={row.day} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '12px 18px', fontWeight: '600', color: '#0f172a' }}>
                                  {row.day} {row.day === todayBangkok && <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', marginLeft: '6px' }}>วันนี้</span>}
                                </td>
                                <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: '700', color: '#15803d' }}>
                                  {(row.unique_visitors ?? row.visitors ?? 0).toLocaleString()} คน
                                </td>
                                <td style={{ padding: '12px 18px', textAlign: 'right', color: '#0369a1', fontWeight: '600' }}>
                                  {(row.total_pageviews ?? row.pageviews ?? 0).toLocaleString()} ครั้ง
                                </td>
                                <td style={{ padding: '12px 18px', textAlign: 'right', color: '#0284c7', fontWeight: '600' }}>
                                  {row.desktop_users ?? 0}
                                </td>
                                <td style={{ padding: '12px 18px', textAlign: 'right', color: '#16a34a', fontWeight: '600' }}>
                                  {row.mobile_users ?? 0}
                                </td>
                                <td style={{ padding: '12px 18px', textAlign: 'right', color: '#d97706', fontWeight: '600' }}>
                                  {row.tablet_users ?? 0}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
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
                  ชื่อกิจกรรม / การประกวด *
                </label>
                <input
                  type="text"
                  required
                  value={exhibitionForm.title_th}
                  onChange={(e) => setExhibitionForm({ ...exhibitionForm, title_th: e.target.value, title_en: e.target.value })}
                  placeholder="เช่น การประกวดมันสำปะหลัง ครั้งที่ 5"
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#166534', marginBottom: '4px' }}>
                    วันและเวลา (กำหนดการ) *
                  </label>
                  <input
                    type="text"
                    value={exhibitionForm.time_info_th}
                    onChange={(e) => setExhibitionForm({ ...exhibitionForm, time_info_th: e.target.value })}
                    placeholder="เช่น 27 พฤศจิกายน 2569 (เวลา 09.00 - 16.30 น.)"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #16a34a', fontSize: '14px', boxSizing: 'border-box', background: '#f0fdf4' }}
                  />
                  <span style={{ fontSize: '11px', color: '#15803d', marginTop: '2px', display: 'block' }}>
                    * แสดงใน "• วันและเวลา:" ด้านล่างของหน้ารายละเอียด
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#166534', marginBottom: '4px' }}>
                    สถานที่จัดงาน *
                  </label>
                  <input
                    type="text"
                    value={exhibitionForm.location_info_th}
                    onChange={(e) => setExhibitionForm({ ...exhibitionForm, location_info_th: e.target.value })}
                    placeholder="เช่น ณ หอประชุมวิโรจน์อิ่มพิทักษ์ มก. ฉกส."
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #16a34a', fontSize: '14px', boxSizing: 'border-box', background: '#f0fdf4' }}
                  />
                  <span style={{ fontSize: '11px', color: '#15803d', marginTop: '2px', display: 'block' }}>
                    * แสดงใน "• สถานที่:" ด้านล่างของหน้ารายละเอียด และใต้ชื่อการ์ด
                  </span>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                  รายละเอียดกิจกรรม (ข้อความเต็ม)
                </label>
                <textarea
                  rows={6}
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
                  ชื่อร้านค้า *
                </label>
                <input
                  type="text"
                  required
                  value={stallForm.name}
                  onChange={(e) => setStallForm({ ...stallForm, name: e.target.value })}
                  placeholder="เช่น เขย่านม (นมสดสตรอเบอร์รี่)"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#166534', marginBottom: '4px' }}>
                  ข้อความแนะนำร้านค้า (ตัวหนังสือสีเขียว) *
                </label>
                <input
                  type="text"
                  required
                  value={stallForm.tag}
                  onChange={(e) => setStallForm({ ...stallForm, tag: e.target.value })}
                  placeholder="เช่น โซนนิสิต · เครื่องดื่ม หรือ โซน A · อาหาร"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #16a34a', fontSize: '14px', boxSizing: 'border-box', background: '#f0fdf4' }}
                />
                <span style={{ fontSize: '11px', color: '#15803d', marginTop: '2px', display: 'block' }}>
                  * ข้อความนี้จะแสดงเป็นตัวหนังสือสีเขียวด้านบนรายละเอียดสินค้า ในหน้าร้านค้าและเวลาแตะดูรูป
                </span>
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
                  รายละเอียดสินค้า
                </label>
                <textarea
                  rows={3}
                  value={stallForm.description}
                  onChange={(e) => setStallForm({ ...stallForm, description: e.target.value })}
                  placeholder="เช่น นมสดสตรอเบอร์รี่หอมหวาน ขวดละ 20 บาท..."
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

      {/* MODAL: ADD / EDIT PAGE & MENU */}
      {editingPage && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.65)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '18px',
            maxWidth: '720px',
            width: '100%',
            maxHeight: '92vh',
            overflowY: 'auto',
            padding: '24px 28px',
            boxShadow: '0 25px 50px rgba(0,0,0,0.3)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#166534', margin: 0 }}>
                  {editingPage.isNew
                    ? '✨ เพิ่มหน้าเว็บ & เมนูใหม่'
                    : `แก้ไขเมนู/หน้าเว็บ: "${editingPage.menu_title}"`}
                </h3>
                <p style={{ fontSize: '12px', color: '#64748b', margin: '3px 0 0' }}>
                  อัปเดตพร้อมกันทั้งแถบเมนูบนคอมพิวเตอร์ และเมนู 3 ขีดบนโทรศัพท์มือถือ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPage(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={savePage} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Section 1: Menu Bar & Mobile Drawer Settings */}
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '13px', fontWeight: '700', color: '#166534' }}>
                  1. ตั้งค่าปุ่มเมนู (แถบบนคอม & เมนู 3 ขีดในมือถือ)
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                      ชื่อที่แสดงบนแถบเมนู *
                    </label>
                    <input
                      type="text"
                      required
                      value={pageForm.menu_title}
                      onChange={(e) => setPageForm({ ...pageForm, menu_title: e.target.value })}
                      placeholder="เช่น ตารางคอนเสิร์ต, จุดจอดรถ, OPEN HOUSE"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #86efac', fontSize: '14px', boxSizing: 'border-box', background: '#fff' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                      คำอธิบายย่อยใต้ชื่อ (แสดงในเมนู 3 ขีดบนมือถือ)
                    </label>
                    <input
                      type="text"
                      value={pageForm.menu_subtitle}
                      onChange={(e) => setPageForm({ ...pageForm, menu_subtitle: e.target.value })}
                      placeholder="เช่น รายชื่อศิลปินตลอด 10 วัน"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box', background: '#fff' }}
                    />
                  </div>
                </div>

                {/* Icon Picker */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                    <label style={{ fontSize: '12.5px', fontWeight: '600', color: '#374151' }}>
                      เลือกไอคอนสำหรับเมนู 3 ขีดบนมือถือ (จิ้มเลือกได้เลย หรืออัปโหลดรูปไอคอนเอง):
                    </label>
                    <label style={{
                      background: '#fff',
                      color: '#15803d',
                      border: '1px solid #86efac',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      fontWeight: '600',
                      cursor: isUploading ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}>
                      <Upload size={13} />
                      <span>{isUploading ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปไอคอนเอง'}</span>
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
                              setPageForm((prev) => ({ ...prev, icon: data.url }));
                              showToast('อัปโหลดไอคอนสำเร็จ!');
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

                  {/* Preview how it looks on Mobile 3-bar menu */}
                  <div style={{
                    background: '#fff',
                    border: '1px solid #bbf7d0',
                    borderRadius: '14px',
                    padding: '10px 14px',
                    marginBottom: '10px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '12px',
                    minWidth: '240px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                  }}>
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      background: '#154c2e',
                      color: '#facc15',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <RenderMenuIcon icon={pageForm.icon} size={18} />
                    </div>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#154c2e' }}>
                        {pageForm.menu_title || 'ตัวอย่างชื่อเมนูบนมือถือ'}
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                        {pageForm.menu_subtitle || 'คำอธิบายย่อยใต้เมนู'}
                      </div>
                    </div>
                  </div>

                  {/* Grid of 27 built-in icons */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))',
                    gap: '6px',
                    maxHeight: '175px',
                    overflowY: 'auto',
                    background: '#fff',
                    padding: '8px',
                    borderRadius: '10px',
                    border: '1px solid #dcfce7'
                  }}>
                    {MENU_ICONS.map(({ name, label, Icon }) => {
                      const selected = pageForm.icon === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setPageForm({ ...pageForm, icon: name })}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '8px 4px',
                            borderRadius: '8px',
                            border: selected ? '2px solid #15803d' : '1px solid #e2e8f0',
                            background: selected ? '#dcfce7' : '#fff',
                            color: selected ? '#166534' : '#475569',
                            cursor: 'pointer',
                            fontSize: '10.5px',
                            fontWeight: selected ? '700' : '500'
                          }}
                        >
                          <Icon size={17} />
                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Section 2: Page Content (Only for custom pages, not built-in interactive pages like Map/Shops) */}
              {editingPage.page_type && editingPage.page_type.startsWith('builtin_') ? (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  fontSize: '13px',
                  color: '#475569'
                }}>
                  💡 <strong>หมายเหตุ:</strong> เมนูนี้เป็นหน้าระบบพิเศษของเว็บไซต์ (เช่น หน้าหลัก, แผนที่ Interactive, หน้ารวมร้านค้า หรือข้อมูลติดต่อมหาวิทยาลัย) จึงแก้ไขได้เฉพาะชื่อเมนู คำอธิบาย ไอคอน และการแสดงผลครับ
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#1e293b' }}>
                    2. เนื้อหาภายในหน้าเว็บนี้ (เมื่อผู้ใช้คลิกเข้ามาดู)
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                      หัวข้อใหญ่ในหน้าเว็บ *
                    </label>
                    <input
                      type="text"
                      required
                      value={pageForm.content_title}
                      onChange={(e) => setPageForm({ ...pageForm, content_title: e.target.value })}
                      placeholder="เช่น ตารางการแสดงเวทีกลาง งานเกษตรแฟร์ นนทรีอีสาน ครั้งที่ 20"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', boxSizing: 'border-box' }}
                    />
                  </div>

                  {/* Image Upload for Page */}
                  <div style={{
                    background: '#f8fafc',
                    border: '1.5px dashed #cbd5e1',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <label style={{ fontSize: '12.5px', fontWeight: '700', color: '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ImageIcon size={16} /> รูปภาพโปสเตอร์ / ภาพประกอบหน้าเว็บ (ไม่บังคับ)
                      </label>
                      <label style={{
                        background: isUploading ? '#94a3b8' : '#15803d',
                        color: '#fff',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: isUploading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <Upload size={14} />
                        <span>{isUploading ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปภาพ'}</span>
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
                                setPageForm((prev) => ({ ...prev, image_url: data.url }));
                                showToast('อัปโหลดรูปภาพหน้าเว็บสำเร็จ!');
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

                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      {pageForm.image_url && (
                        <img
                          src={pageForm.image_url.startsWith('http') ? pageForm.image_url : `/kasetfair${pageForm.image_url.startsWith('/') ? '' : '/'}${pageForm.image_url}`}
                          alt=""
                          style={{ width: '64px', height: '80px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #cbd5e1', flexShrink: 0 }}
                        />
                      )}
                      <input
                        type="text"
                        value={pageForm.image_url}
                        onChange={(e) => setPageForm({ ...pageForm, image_url: e.target.value })}
                        placeholder="เว้นว่างได้หากไม่มีรูป หรือวางลิงก์รูปภาพ..."
                        style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '13px' }}
                      />
                      {pageForm.image_url && (
                        <button
                          type="button"
                          onClick={() => setPageForm({ ...pageForm, image_url: '' })}
                          style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '8px 10px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontWeight: '600' }}
                        >
                          ลบรูป
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12.5px', fontWeight: '600', color: '#166534', marginBottom: '4px' }}>
                        วันและเวลาจัดงาน (ไม่บังคับ)
                      </label>
                      <input
                        type="text"
                        value={pageForm.time_info}
                        onChange={(e) => setPageForm({ ...pageForm, time_info: e.target.value })}
                        placeholder="เช่น 27 พ.ย. – 6 ธ.ค. 2569"
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12.5px', fontWeight: '600', color: '#166534', marginBottom: '4px' }}>
                        สถานที่ (ไม่บังคับ)
                      </label>
                      <input
                        type="text"
                        value={pageForm.location_info}
                        onChange={(e) => setPageForm({ ...pageForm, location_info: e.target.value })}
                        placeholder="เช่น เวทีกลาง มก.ฉกส."
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: '600', color: '#374151', marginBottom: '4px' }}>
                      รายละเอียดเนื้อหา
                    </label>
                    <textarea
                      rows={6}
                      value={pageForm.description}
                      onChange={(e) => setPageForm({ ...pageForm, description: e.target.value })}
                      placeholder="พิมพ์เนื้อหา ข้อมูล หรือรายละเอียดที่ต้องการให้แสดงในหน้านี้..."
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '13px', boxSizing: 'border-box', fontFamily: 'inherit' }}
                    />
                  </div>

                  {/* External Link Button Option */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                        ลิงก์ปุ่มกดภายนอก (เช่น ฟอร์มลงทะเบียน / เว็บไซต์)
                      </label>
                      <input
                        type="text"
                        value={pageForm.external_url}
                        onChange={(e) => setPageForm({ ...pageForm, external_url: e.target.value })}
                        placeholder="https://... (เว้นว่างได้หากไม่มีปุ่มลิงก์)"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                        ข้อความบนปุ่มลิงก์
                      </label>
                      <input
                        type="text"
                        value={pageForm.external_label}
                        onChange={(e) => setPageForm({ ...pageForm, external_label: e.target.value })}
                        placeholder="เช่น ลงทะเบียนเข้าร่วมงาน"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setEditingPage(null)}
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
                  <Save size={16} /> บันทึกเมนู & หน้าเว็บ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
