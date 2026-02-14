'use client';

import { useState, useEffect } from 'react';
import { supabase, getUser, signOut } from '../lib/supabase';
import AuthComponent from '../components/AuthComponent';

export default function Home() {
  // 認証関連のstate
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState('');
  
  // 既存のstate
  const [cases, setCases] = useState([]);
  const [formData, setFormData] = useState({
    companyName: '',
    employeeName: '',
    conversionDate: '',
    beforeSalary: '',
    afterSalary: '',
    salaryPaymentDay: '25',
    salaryPaymentType: 'current',
    status: '未申請',
    memo: ''
  });
  const [editingCase, setEditingCase] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortConfig, setSortConfig] = useState({ key: 'conversionDate', direction: 'desc' });
  const [selectedCases, setSelectedCases] = useState([]);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [showDashboard, setShowDashboard] = useState(true);

  // 認証状態の監視
  useEffect(() => {
    checkUser();
    
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        await fetchCases(session.user.id);
      } else {
        setUser(null);
        setCases([]);
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, []);

  const checkUser = async () => {
    try {
      const currentUser = await getUser();
      setUser(currentUser);
      if (currentUser) {
        await fetchCases(currentUser.id);
      }
    } catch (error) {
      console.error('Error checking user:', error);
    } finally {
      setLoading(false);
    }
  };

  // Supabaseからデータ取得
  const fetchCases = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('cases')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formattedCases = data.map(c => ({
        id: c.id,
        companyName: c.company_name,
        employeeName: c.employee_name,
        conversionDate: c.conversion_date,
        beforeSalary: c.before_salary,
        afterSalary: c.after_salary,
        salaryPaymentDay: c.salary_payment_day,
        salaryPaymentType: c.salary_payment_type,
        sixMonthSalaryDate: c.six_month_salary_date,
        applicationStartDate: c.application_start_date,
        deadlineDate: c.deadline_date,
        increaseRate: c.increase_rate,
        status: c.status,
        memo: c.memo || ''
      }));

      setCases(formattedCases);
    } catch (error) {
      console.error('Error fetching cases:', error);
      showSaveStatus('データの取得に失敗しました', 'error');
    }
  };

  const showSaveStatus = (message, type = 'success') => {
    setSaveStatus({ message, type });
    setTimeout(() => setSaveStatus(''), 3000);
  };

  const holidays = [
    '2024-01-01', '2024-01-08', '2024-02-11', '2024-02-12', '2024-02-23',
    '2024-03-20', '2024-04-29', '2024-05-03', '2024-05-04', '2024-05-05',
    '2024-05-06', '2024-07-15', '2024-08-11', '2024-08-12', '2024-09-16',
    '2024-09-22', '2024-09-23', '2024-10-14', '2024-11-03', '2024-11-04',
    '2024-11-23',
    '2025-01-01', '2025-01-13', '2025-02-11', '2025-02-23', '2025-02-24',
    '2025-03-20', '2025-04-29', '2025-05-03', '2025-05-04', '2025-05-05',
    '2025-05-06', '2025-07-21', '2025-08-11', '2025-09-15', '2025-09-23',
    '2025-10-13', '2025-11-03', '2025-11-23', '2025-11-24',
    '2026-01-01', '2026-01-12', '2026-02-11', '2026-02-23', '2026-03-20',
    '2026-04-29', '2026-05-03', '2026-05-04', '2026-05-05', '2026-05-06',
    '2026-07-20', '2026-08-11', '2026-09-21', '2026-09-22', '2026-09-23',
    '2026-10-12', '2026-11-03', '2026-11-23', '2026-12-23',
    '2027-01-01', '2027-01-11', '2027-02-11', '2027-02-23', '2027-03-20',
    '2027-03-22', '2027-04-29', '2027-05-03', '2027-05-04', '2027-05-05',
    '2027-07-19', '2027-08-11', '2027-09-20', '2027-09-23', '2027-10-11',
    '2027-11-03', '2027-11-23', '2027-12-23'
  ];

  const formatDate = (date) => {
    return date.toISOString().split('T')[0];
  };

  const isBusinessDay = (date) => {
    const dayOfWeek = date.getDay();
    const dateStr = formatDate(date);
    if (dayOfWeek === 0 || dayOfWeek === 6 || holidays.includes(dateStr)) {
      return false;
    }
    return true;
  };

  const getPreviousBusinessDay = (date) => {
    const result = new Date(date);
    while (!isBusinessDay(result)) {
      result.setDate(result.getDate() - 1);
    }
    return result;
  };

  const calculateSalaryPaymentDate = (conversionDate, paymentDay, paymentType) => {
    const sixMonthsLater = new Date(conversionDate);
    sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 6);
    if (paymentType === 'next') {
      sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 1);
    }
    sixMonthsLater.setDate(parseInt(paymentDay));
    return sixMonthsLater;
  };

  const calculateIncrease = (before, after) => {
    if (!before || !after || before === 0) return 0;
    return ((after - before) / before * 100).toFixed(2);
  };

  const getDeadlineStatus = (deadlineDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(deadlineDate);
    deadline.setHours(0, 0, 0, 0);
    const daysUntilDeadline = Math.floor((deadline - today) / (1000 * 60 * 60 * 24));
    
    if (daysUntilDeadline < 0) {
      return { status: '期限切れ', color: '#ef4444', bgColor: 'rgba(239, 68, 68, 0.2)', days: daysUntilDeadline };
    } else if (daysUntilDeadline <= 14) {
      return { status: '期限間近', color: '#fb923c', bgColor: 'rgba(251, 146, 60, 0.2)', days: daysUntilDeadline };
    } else {
      return { status: '未申請', color: '#4ade80', bgColor: 'rgba(74, 222, 128, 0.2)', days: daysUntilDeadline };
    }
  };

  const calculateSubsidy = (beforeSalary, afterSalary, increaseRate) => {
    let baseAmount = 570000;
    const rate = parseFloat(increaseRate);
    if (rate >= 5) return baseAmount + 190000;
    else if (rate >= 3) return baseAmount + 95000;
    return 0;
  };

  const statusFlow = ['未申請', '申請中', '申請済', '承認済'];
  
  const advanceStatus = async (caseItem) => {
    const currentIndex = statusFlow.indexOf(caseItem.status);
    if (currentIndex < statusFlow.length - 1 && caseItem.status !== '不承認') {
      const newStatus = statusFlow[currentIndex + 1];
      await updateCaseInDB({ ...caseItem, status: newStatus });
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case '未申請': return { color: '#fb923c', bgColor: 'rgba(251, 146, 60, 0.2)' };
      case '申請中': return { color: '#60a5fa', bgColor: 'rgba(96, 165, 250, 0.2)' };
      case '申請済': return { color: '#a855f7', bgColor: 'rgba(168, 85, 247, 0.2)' };
      case '承認済': return { color: '#4ade80', bgColor: 'rgba(74, 222, 128, 0.2)' };
      case '不承認': return { color: '#ef4444', bgColor: 'rgba(239, 68, 68, 0.2)' };
      default: return { color: '#a8dadc', bgColor: 'rgba(168, 218, 220, 0.2)' };
    }
  };

  const getDashboardStats = () => {
    const total = cases.length;
    const unapplied = cases.filter(c => c.status === '未申請').length;
    const applying = cases.filter(c => c.status === '申請中').length;
    const applied = cases.filter(c => c.status === '申請済').length;
    const approved = cases.filter(c => c.status === '承認済').length;
    const rejected = cases.filter(c => c.status === '不承認').length;
    
    const totalSubsidy = cases
      .filter(c => c.status === '承認済')
      .reduce((sum, c) => sum + calculateSubsidy(c.beforeSalary, c.afterSalary, c.increaseRate), 0);
    
    const expectedSubsidy = cases
      .filter(c => parseFloat(c.increaseRate) >= 3)
      .reduce((sum, c) => sum + calculateSubsidy(c.beforeSalary, c.afterSalary, c.increaseRate), 0);

    const nearDeadline = cases.filter(c => {
      const deadlineStatus = getDeadlineStatus(c.deadlineDate);
      return deadlineStatus.status === '期限間近';
    }).length;

    return { total, unapplied, applying, applied, approved, rejected, totalSubsidy, expectedSubsidy, nearDeadline };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const conversionDate = new Date(formData.conversionDate);
    const salaryPaymentDate = calculateSalaryPaymentDate(conversionDate, formData.salaryPaymentDay, formData.salaryPaymentType);
    const adjustedSalaryPaymentDate = getPreviousBusinessDay(salaryPaymentDate);
    const applicationStartDate = new Date(adjustedSalaryPaymentDate);
    applicationStartDate.setDate(applicationStartDate.getDate() + 1);
    const deadlineDateTemp = new Date(applicationStartDate);
    deadlineDateTemp.setMonth(deadlineDateTemp.getMonth() + 2);
    deadlineDateTemp.setDate(deadlineDateTemp.getDate() - 1);
    const deadlineDate = getPreviousBusinessDay(deadlineDateTemp);
    const increaseRate = calculateIncrease(parseFloat(formData.beforeSalary), parseFloat(formData.afterSalary));

    try {
      const { data, error } = await supabase
        .from('cases')
        .insert([{
          user_id: user.id,
          company_name: formData.companyName,
          employee_name: formData.employeeName,
          conversion_date: formData.conversionDate,
          before_salary: parseFloat(formData.beforeSalary),
          after_salary: parseFloat(formData.afterSalary),
          salary_payment_day: formData.salaryPaymentDay,
          salary_payment_type: formData.salaryPaymentType,
          six_month_salary_date: formatDate(adjustedSalaryPaymentDate),
          application_start_date: formatDate(applicationStartDate),
          deadline_date: formatDate(deadlineDate),
          increase_rate: increaseRate,
          status: formData.status,
          memo: formData.memo
        }])
        .select();

      if (error) throw error;

      await fetchCases(user.id);
      
      setFormData({
        companyName: '',
        employeeName: '',
        conversionDate: '',
        beforeSalary: '',
        afterSalary: '',
        salaryPaymentDay: '25',
        salaryPaymentType: 'current',
        status: '未申請',
        memo: ''
      });

      showSaveStatus('案件を登録しました');
    } catch (error) {
      console.error('Error creating case:', error);
      showSaveStatus('登録に失敗しました', 'error');
    }
  };

  const deleteCase = (id) => {
    setDeleteConfirm(id);
  };

  const confirmDelete = async () => {
    try {
      const { error } = await supabase
        .from('cases')
        .delete()
        .eq('id', deleteConfirm);

      if (error) throw error;

      await fetchCases(user.id);
      setDeleteConfirm(null);
      showSaveStatus('案件を削除しました');
    } catch (error) {
      console.error('Error deleting case:', error);
      showSaveStatus('削除に失敗しました', 'error');
    }
  };

  const cancelDelete = () => {
    setDeleteConfirm(null);
  };

  const bulkDelete = async () => {
    if (selectedCases.length === 0) return;
    if (!confirm(`${selectedCases.length}件の案件を削除しますか？`)) return;

    try {
      const { error } = await supabase
        .from('cases')
        .delete()
        .in('id', selectedCases);

      if (error) throw error;

      await fetchCases(user.id);
      setSelectedCases([]);
      showSaveStatus(`${selectedCases.length}件の案件を削除しました`);
    } catch (error) {
      console.error('Error bulk deleting:', error);
      showSaveStatus('一括削除に失敗しました', 'error');
    }
  };

  const toggleSelectCase = (id) => {
    if (selectedCases.includes(id)) {
      setSelectedCases(selectedCases.filter(cId => cId !== id));
    } else {
      setSelectedCases([...selectedCases, id]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedCases.length === filteredAndSortedCases().length) {
      setSelectedCases([]);
    } else {
      setSelectedCases(filteredAndSortedCases().map(c => c.id));
    }
  };

  const startEdit = (caseItem) => {
    setEditingCase(caseItem);
  };

  const cancelEdit = () => {
    setEditingCase(null);
  };

  const updateCaseInDB = async (updatedCase) => {
    try {
      const { error } = await supabase
        .from('cases')
        .update({
          company_name: updatedCase.companyName,
          employee_name: updatedCase.employeeName,
          conversion_date: updatedCase.conversionDate,
          before_salary: updatedCase.beforeSalary,
          after_salary: updatedCase.afterSalary,
          salary_payment_day: updatedCase.salaryPaymentDay,
          salary_payment_type: updatedCase.salaryPaymentType,
          six_month_salary_date: updatedCase.sixMonthSalaryDate,
          application_start_date: updatedCase.applicationStartDate,
          deadline_date: updatedCase.deadlineDate,
          increase_rate: updatedCase.increaseRate,
          status: updatedCase.status,
          memo: updatedCase.memo
        })
        .eq('id', updatedCase.id);

      if (error) throw error;

      await fetchCases(user.id);
      showSaveStatus('更新しました');
    } catch (error) {
      console.error('Error updating case:', error);
      showSaveStatus('更新に失敗しました', 'error');
    }
  };

  const saveEdit = async () => {
    if (editingCase) {
      const conversionDate = new Date(editingCase.conversionDate);
      const salaryPaymentDate = calculateSalaryPaymentDate(conversionDate, editingCase.salaryPaymentDay, editingCase.salaryPaymentType);
      const adjustedSalaryPaymentDate = getPreviousBusinessDay(salaryPaymentDate);
      const applicationStartDate = new Date(adjustedSalaryPaymentDate);
      applicationStartDate.setDate(applicationStartDate.getDate() + 1);
      const deadlineDateTemp = new Date(applicationStartDate);
      deadlineDateTemp.setMonth(deadlineDateTemp.getMonth() + 2);
      deadlineDateTemp.setDate(deadlineDateTemp.getDate() - 1);
      const deadlineDate = getPreviousBusinessDay(deadlineDateTemp);
      const increaseRate = calculateIncrease(parseFloat(editingCase.beforeSalary), parseFloat(editingCase.afterSalary));

      const updatedCase = {
        ...editingCase,
        beforeSalary: parseFloat(editingCase.beforeSalary),
        afterSalary: parseFloat(editingCase.afterSalary),
        sixMonthSalaryDate: formatDate(adjustedSalaryPaymentDate),
        applicationStartDate: formatDate(applicationStartDate),
        deadlineDate: formatDate(deadlineDate),
        increaseRate: increaseRate
      };

      await updateCaseInDB(updatedCase);
      setEditingCase(null);
    }
  };

  const filteredAndSortedCases = () => {
    let filtered = cases.filter(c => {
      const matchesSearch = 
        c.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.employeeName.toLowerCase().includes(searchTerm.toLowerCase());
      
      if (statusFilter === 'all') return matchesSearch;
      if (statusFilter === 'unapplied' && c.status === '未申請') return matchesSearch;
      if (statusFilter === 'applying' && c.status === '申請中') return matchesSearch;
      if (statusFilter === 'applied' && c.status === '申請済') return matchesSearch;
      if (statusFilter === 'approved' && c.status === '承認済') return matchesSearch;
      if (statusFilter === 'rejected' && c.status === '不承認') return matchesSearch;
      
      const deadlineStatus = getDeadlineStatus(c.deadlineDate);
      if (statusFilter === 'warning' && deadlineStatus.status === '期限間近') return matchesSearch;
      if (statusFilter === 'expired' && deadlineStatus.status === '期限切れ') return matchesSearch;
      
      return false;
    });

    filtered.sort((a, b) => {
      let aValue = a[sortConfig.key];
      let bValue = b[sortConfig.key];
      if (sortConfig.key === 'increaseRate') {
        aValue = parseFloat(aValue);
        bValue = parseFloat(bValue);
      }
      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  };

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction: sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc'
    });
  };

  const exportToCSV = () => {
    const headers = ['会社名', '対象者名', '転換日', '転換前給与', '転換後給与', '上昇率', '助成金額', 'ステータス', '6か月後給与支払日', '申請開始日', '申請期限', 'メモ'];
    const rows = filteredAndSortedCases().map(c => [
      c.companyName,
      c.employeeName,
      c.conversionDate,
      c.beforeSalary,
      c.afterSalary,
      c.increaseRate + '%',
      calculateSubsidy(c.beforeSalary, c.afterSalary, c.increaseRate),
      c.status,
      c.sixMonthSalaryDate,
      c.applicationStartDate,
      c.deadlineDate,
      c.memo || ''
    ]);
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `助成金管理_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const exportToJSON = () => {
    const json = JSON.stringify(cases, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `助成金管理_バックアップ_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const handleLogout = async () => {
    await signOut();
    setUser(null);
    setCases([]);
  };

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#00d4ff',
        fontSize: '1.2rem',
        fontFamily: '"Noto Sans JP", sans-serif'
      }}>
        読み込み中...
      </div>
    );
  }

  if (!user) {
    return <AuthComponent />;
  }

  // メインアプリのレンダリング（次の部分に続く）
            <button
              onClick={() => setShowDashboard(false)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                background: 'rgba(255, 255, 255, 0.1)',
                color: '#a8dadc',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              非表示
            </button>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '20px'
          }}>
            {(() => {
              const stats = getDashboardStats();
              return (
                <>
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(0, 212, 255, 0.1) 0%, rgba(0, 153, 204, 0.1) 100%)',
                    borderRadius: '12px',
                    padding: '20px',
                    border: '1px solid rgba(0, 212, 255, 0.2)'
                  }}>
                    <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>総案件数</div>
                    <div style={{fontSize: '2rem', color: '#00d4ff', fontWeight: '700'}}>{stats.total}</div>
                  </div>
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(251, 146, 60, 0.1) 0%, rgba(249, 115, 22, 0.1) 100%)',
                    borderRadius: '12px',
                    padding: '20px',
                    border: '1px solid rgba(251, 146, 60, 0.2)'
                  }}>
                    <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>未申請</div>
                    <div style={{fontSize: '2rem', color: '#fb923c', fontWeight: '700'}}>{stats.unapplied}</div>
                  </div>
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(96, 165, 250, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%)',
                    borderRadius: '12px',
                    padding: '20px',
                    border: '1px solid rgba(96, 165, 250, 0.2)'
                  }}>
                    <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>申請中</div>
                    <div style={{fontSize: '2rem', color: '#60a5fa', fontWeight: '700'}}>{stats.applying}</div>
                  </div>
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(147, 51, 234, 0.1) 100%)',
                    borderRadius: '12px',
                    padding: '20px',
                    border: '1px solid rgba(168, 85, 247, 0.2)'
                  }}>
                    <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>申請済</div>
                    <div style={{fontSize: '2rem', color: '#a855f7', fontWeight: '700'}}>{stats.applied}</div>
                  </div>
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.1) 0%, rgba(34, 197, 94, 0.1) 100%)',
                    borderRadius: '12px',
                    padding: '20px',
                    border: '1px solid rgba(74, 222, 128, 0.2)'
                  }}>
                    <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>承認済</div>
                    <div style={{fontSize: '2rem', color: '#4ade80', fontWeight: '700'}}>{stats.approved}</div>

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
      padding: '40px 20px',
      fontFamily: '"Noto Sans JP", sans-serif'
    }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        {/* ヘッダー */}
        <div style={{
          textAlign: 'center',
          marginBottom: '50px',
          animation: 'fadeIn 0.8s ease-out',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '20px'
        }}>
          <div style={{ flex: 1, textAlign: 'left' }}>
            <h1 style={{
              fontSize: '2.5rem',
              color: '#00d4ff',
              marginBottom: '10px',
              fontWeight: '700',
              textShadow: '0 0 20px rgba(0, 212, 255, 0.3)',
              letterSpacing: '2px'
            }}>
              キャリアアップ助成金管理
            </h1>
            <p style={{ color: '#a8dadc', fontSize: '0.95rem', letterSpacing: '1px' }}>
              正社員転換コース
            </p>
          </div>
          <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ color: '#a8dadc', fontSize: '0.9rem' }}>
              {user.email}
            </span>
            <button
              onClick={handleLogout}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                background: 'rgba(239, 68, 68, 0.1)',
                color: '#ef4444',
                fontSize: '0.9rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.3s ease'
              }}
              onMouseEnter={(e) => {
                e.target.style.background = 'rgba(239, 68, 68, 0.2)';
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'rgba(239, 68, 68, 0.1)';
              }}
            >
              ログアウト
            </button>
          </div>
        </div>

        {/* 保存ステータス通知 */}
        {saveStatus && (
          <div style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '12px 20px',
            borderRadius: '8px',
            background: saveStatus.type === 'error' 
              ? 'rgba(239, 68, 68, 0.95)' 
              : 'rgba(74, 222, 128, 0.95)',
            color: '#fff',
            fontSize: '0.9rem',
            fontWeight: '600',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
            zIndex: 1000,
            animation: 'slideInRight 0.3s ease-out'
          }}>
            {saveStatus.message}
          </div>
        )}

        {/* ダッシュボード */}
        {showDashboard && cases.length > 0 && (
          <div style={{
            background: 'rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(10px)',
            borderRadius: '16px',
            padding: '30px',
            marginBottom: '40px',
            border: '1px solid rgba(0, 212, 255, 0.1)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
            animation: 'slideUp 0.6s ease-out'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px'
            }}>
              <h2 style={{
                fontSize: '1.3rem',
                color: '#00d4ff',
                fontWeight: '600',
                margin: 0
              }}>
                📊 ダッシュボード
              </h2>
              <button
                onClick={() => setShowDashboard(false)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'rgba(255, 255, 255, 0.1)',
                  color: '#a8dadc',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                非表示
              </button>
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '20px'
            }}>
              {(() => {
                const stats = getDashboardStats();
                return (
                  <>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(0, 212, 255, 0.1) 0%, rgba(0, 153, 204, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(0, 212, 255, 0.2)'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>総案件数</div>
                      <div style={{fontSize: '2rem', color: '#00d4ff', fontWeight: '700'}}>{stats.total}</div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(251, 146, 60, 0.1) 0%, rgba(249, 115, 22, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(251, 146, 60, 0.2)'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>未申請</div>
                      <div style={{fontSize: '2rem', color: '#fb923c', fontWeight: '700'}}>{stats.unapplied}</div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(96, 165, 250, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(96, 165, 250, 0.2)'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>申請中</div>
                      <div style={{fontSize: '2rem', color: '#60a5fa', fontWeight: '700'}}>{stats.applying}</div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(147, 51, 234, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(168, 85, 247, 0.2)'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>申請済</div>
                      <div style={{fontSize: '2rem', color: '#a855f7', fontWeight: '700'}}>{stats.applied}</div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.1) 0%, rgba(34, 197, 94, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(74, 222, 128, 0.2)'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>承認済</div>
                      <div style={{fontSize: '2rem', color: '#4ade80', fontWeight: '700'}}>{stats.approved}</div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(239, 68, 68, 0.2)'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>期限間近</div>
                      <div style={{fontSize: '2rem', color: '#ef4444', fontWeight: '700'}}>{stats.nearDeadline}</div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.1) 0%, rgba(234, 179, 8, 0.1) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(250, 204, 21, 0.2)',
                      gridColumn: 'span 2'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>期待助成金総額</div>
                      <div style={{fontSize: '1.8rem', color: '#facc15', fontWeight: '700'}}>
                        ¥{stats.expectedSubsidy.toLocaleString()}
                      </div>
                    </div>
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, rgba(22, 163, 74, 0.15) 100%)',
                      borderRadius: '12px',
                      padding: '20px',
                      border: '1px solid rgba(34, 197, 94, 0.3)',
                      gridColumn: 'span 2'
                    }}>
                      <div style={{fontSize: '0.85rem', color: '#a8dadc', marginBottom: '8px'}}>承認済助成金総額</div>
                      <div style={{fontSize: '1.8rem', color: '#22c55e', fontWeight: '700'}}>
                        ¥{stats.totalSubsidy.toLocaleString()}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {!showDashboard && cases.length > 0 && (
          <button
            onClick={() => setShowDashboard(true)}
            style={{
              marginBottom: '20px',
              padding: '10px 20px',
              borderRadius: '8px',
              border: 'none',
              background: 'rgba(0, 212, 255, 0.2)',
              color: '#00d4ff',
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            📊 ダッシュボードを表示
          </button>
        )}
        <div style={{
          background: 'rgba(255, 255, 255, 0.05)',
          backdropFilter: 'blur(10px)',
          borderRadius: '16px',
          padding: '35px',
          marginBottom: '40px',
          border: '1px solid rgba(0, 212, 255, 0.1)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
          animation: 'slideUp 0.6s ease-out'
        }}>
          <h2 style={{
            fontSize: '1.4rem',
            color: '#00d4ff',
            marginBottom: '25px',
            fontWeight: '600'
          }}>
            新規案件登録
          </h2>
          
          <form onSubmit={handleSubmit}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '20px',
              marginBottom: '25px'
            }}>
              {/* 会社名 */}
              <div>
                <label style={labelStyle}>会社名</label>
                <input
                  type="text"
                  required
                  value={formData.companyName}
                  onChange={(e) => setFormData({...formData, companyName: e.target.value})}
                  style={inputFieldStyle}
                />
              </div>

              {/* 対象者名 */}
              <div>
                <label style={labelStyle}>対象者名</label>
                <input
                  type="text"
                  required
                  value={formData.employeeName}
                  onChange={(e) => setFormData({...formData, employeeName: e.target.value})}
                  style={inputFieldStyle}
                />
              </div>

              {/* 転換日 */}
              <div>
                <label style={labelStyle}>転換日</label>
                <input
                  type="date"
                  required
                  value={formData.conversionDate}
                  onChange={(e) => setFormData({...formData, conversionDate: e.target.value})}
                  style={{...inputFieldStyle, colorScheme: 'dark'}}
                />
              </div>

              {/* 転換前基本給 */}
              <div>
                <label style={labelStyle}>転換前基本給（円）</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={formData.beforeSalary}
                  onChange={(e) => setFormData({...formData, beforeSalary: e.target.value})}
                  style={inputFieldStyle}
                />
              </div>

              {/* 転換後基本給 */}
              <div>
                <label style={labelStyle}>転換後基本給（円）</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={formData.afterSalary}
                  onChange={(e) => setFormData({...formData, afterSalary: e.target.value})}
                  style={inputFieldStyle}
                />
              </div>

              {/* 給与支払日 */}
              <div>
                <label style={labelStyle}>給与支払日</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="31"
                  value={formData.salaryPaymentDay}
                  onChange={(e) => setFormData({...formData, salaryPaymentDay: e.target.value})}
                  style={inputFieldStyle}
                />
                <small style={{fontSize: '0.8rem', color: '#a8dadc', marginTop: '4px', display: 'block'}}>
                  毎月の給与支払日（例：25日）
                </small>
              </div>

              {/* 給与支払タイプ */}
              <div>
                <label style={labelStyle}>給与支払タイプ</label>
                <select
                  required
                  value={formData.salaryPaymentType}
                  onChange={(e) => setFormData({...formData, salaryPaymentType: e.target.value})}
                  style={{...inputFieldStyle, cursor: 'pointer'}}
                >
                  <option value="current" style={{background: '#16213e'}}>当月払い</option>
                  <option value="next" style={{background: '#16213e'}}>翌月払い</option>
                </select>
                <small style={{fontSize: '0.8rem', color: '#a8dadc', marginTop: '4px', display: 'block'}}>
                  例：3月分給与を3月25日支払い→当月払い
                </small>
              </div>

              {/* ステータス */}
              <div>
                <label style={labelStyle}>ステータス</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({...formData, status: e.target.value})}
                  style={{...inputFieldStyle, cursor: 'pointer'}}
                >
                  <option value="未申請" style={{background: '#16213e'}}>未申請</option>
                  <option value="申請中" style={{background: '#16213e'}}>申請中</option>
                  <option value="申請済" style={{background: '#16213e'}}>申請済</option>
                  <option value="承認済" style={{background: '#16213e'}}>承認済</option>
                  <option value="不承認" style={{background: '#16213e'}}>不承認</option>
                </select>
              </div>

              {/* メモ・備考 */}
              <div style={{gridColumn: '1 / -1'}}>
                <label style={labelStyle}>メモ・備考</label>
                <textarea
                  value={formData.memo}
                  onChange={(e) => setFormData({...formData, memo: e.target.value})}
                  placeholder="申請に関するメモや備考を記入"
                  rows={3}
                  style={{
                    ...inputFieldStyle,
                    resize: 'vertical',
                    fontFamily: '"Noto Sans JP", sans-serif'
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #00d4ff 0%, #0099cc 100%)',
                color: '#fff',
                fontSize: '1.05rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                boxShadow: '0 4px 15px rgba(0, 212, 255, 0.3)',
                letterSpacing: '1px'
              }}
            >
              登録する
            </button>
          </form>
        </div>

        {cases.length > 0 && (
          <div style={{
            background: 'rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(10px)',
            borderRadius: '16px',
            padding: '35px',
            border: '1px solid rgba(0, 212, 255, 0.1)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
            animation: 'slideUp 0.6s ease-out 0.2s both'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '25px',
              flexWrap: 'wrap',
              gap: '15px'
            }}>
              <h2 style={{
                fontSize: '1.4rem',
                color: '#00d4ff',
                fontWeight: '600',
                margin: 0
              }}>
                案件一覧（{filteredAndSortedCases().length}件）
              </h2>
            </div>

            {/* ツールバー */}
            <div style={{
              display: 'flex',
              gap: '10px',
              marginBottom: '15px',
              flexWrap: 'wrap'
            }}>
              <button onClick={exportToCSV} style={{...buttonStyle, background: 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)'}}>
                📊 CSV出力
              </button>
              <button onClick={exportToJSON} style={{...buttonStyle, background: 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)'}}>
                💾 JSONバックアップ
              </button>
              <label style={{...buttonStyle, background: 'linear-gradient(135deg, #a855f7 0%, #9333ea 100%)', cursor: 'pointer'}}>
                📥 JSONインポート
                <input type="file" accept=".json" onChange={importFromJSON} style={{display: 'none'}} />
              </label>
              <label style={{...buttonStyle, background: 'linear-gradient(135deg, #facc15 0%, #eab308 100%)', cursor: 'pointer'}}>
                📥 CSVインポート
                <input type="file" accept=".csv" onChange={importFromCSV} style={{display: 'none'}} />
              </label>
              {selectedCases.length > 0 && (
                <button onClick={bulkDelete} style={{...buttonStyle, background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'}}>
                  🗑️ 選択削除 ({selectedCases.length})
                </button>
              )}
            </div>

            {/* 検索とフィルター */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '15px',
              marginBottom: '25px'
            }}>
              <input
                type="text"
                placeholder="🔍 会社名・対象者名で検索"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: '10px 15px',
                  borderRadius: '8px',
                  border: '1px solid rgba(0, 212, 255, 0.2)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#fff',
                  fontSize: '0.9rem',
                  outline: 'none'
                }}
              />
              
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '10px 15px',
                  borderRadius: '8px',
                  border: '1px solid rgba(0, 212, 255, 0.2)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#fff',
                  fontSize: '0.9rem',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="all" style={{background: '#16213e'}}>全て表示</option>
                <option value="unapplied" style={{background: '#16213e'}}>未申請</option>
                <option value="applying" style={{background: '#16213e'}}>申請中</option>
                <option value="applied" style={{background: '#16213e'}}>申請済</option>
                <option value="approved" style={{background: '#16213e'}}>承認済</option>
                <option value="rejected" style={{background: '#16213e'}}>不承認</option>
                <option value="warning" style={{background: '#16213e'}}>⚠️ 期限間近</option>
                <option value="expired" style={{background: '#16213e'}}>❌ 期限切れ</option>
              </select>
            </div>
            
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.9rem'
              }}>
                <thead>
                  <tr style={{
                    borderBottom: '2px solid rgba(0, 212, 255, 0.3)'
                  }}>
                    <th style={tableHeaderStyle}>
                      <input
                        type="checkbox"
                        checked={selectedCases.length === filteredAndSortedCases().length && filteredAndSortedCases().length > 0}
                        onChange={toggleSelectAll}
                        style={{cursor: 'pointer'}}
                      />
                    </th>
                    <th style={tableHeaderStyle}>会社名</th>
                    <th style={tableHeaderStyle}>対象者名</th>
                    <th 
                      style={{...tableHeaderStyle, cursor: 'pointer'}}
                      onClick={() => handleSort('conversionDate')}
                    >
                      転換日 {sortConfig.key === 'conversionDate' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                    </th>
                    <th style={tableHeaderStyle}>転換前給与</th>
                    <th style={tableHeaderStyle}>転換後給与</th>
                    <th 
                      style={{...tableHeaderStyle, cursor: 'pointer'}}
                      onClick={() => handleSort('increaseRate')}
                    >
                      上昇率 {sortConfig.key === 'increaseRate' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                    </th>
                    <th style={tableHeaderStyle}>助成金額</th>
                    <th style={tableHeaderStyle}>ステータス</th>
                    <th style={tableHeaderStyle}>6か月後<br/>給与支払日</th>
                    <th style={tableHeaderStyle}>申請開始日</th>
                    <th 
                      style={{...tableHeaderStyle, cursor: 'pointer'}}
                      onClick={() => handleSort('deadlineDate')}
                    >
                      申請期限 {sortConfig.key === 'deadlineDate' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                    </th>
                    <th style={tableHeaderStyle}>期限まで</th>
                    <th style={tableHeaderStyle}>メモ</th>
                    <th style={tableHeaderStyle}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedCases().map((caseItem, index) => {
                    const deadlineStatus = getDeadlineStatus(caseItem.deadlineDate);
                    const subsidyAmount = calculateSubsidy(caseItem.beforeSalary, caseItem.afterSalary, caseItem.increaseRate);
                    const statusColor = getStatusColor(caseItem.status);
                    
                    return (
                      <tr
                        key={caseItem.id}
                        style={{
                          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                          animation: `fadeIn 0.5s ease-out ${index * 0.1}s both`,
                          background: deadlineStatus.status === '期限間近' ? 'rgba(251, 146, 60, 0.05)' : 
                                     deadlineStatus.status === '期限切れ' ? 'rgba(239, 68, 68, 0.05)' : 'transparent'
                        }}
                      >
                        <td style={tableCellStyle}>
                          <input
                            type="checkbox"
                            checked={selectedCases.includes(caseItem.id)}
                            onChange={() => toggleSelectCase(caseItem.id)}
                            style={{cursor: 'pointer'}}
                          />
                        </td>
                        <td style={tableCellStyle}>{caseItem.companyName}</td>
                        <td style={tableCellStyle}>{caseItem.employeeName}</td>
                        <td style={tableCellStyle}>{caseItem.conversionDate}</td>
                        <td style={tableCellStyle}>¥{caseItem.beforeSalary.toLocaleString()}</td>
                        <td style={tableCellStyle}>¥{caseItem.afterSalary.toLocaleString()}</td>
                        <td style={tableCellStyle}>
                          <span style={{
                            color: parseFloat(caseItem.increaseRate) >= 3 ? '#4ade80' : '#fb923c',
                            fontWeight: '600'
                          }}>
                            {caseItem.increaseRate}%
                          </span>
                        </td>
                        <td style={tableCellStyle}>
                          <span style={{
                            color: subsidyAmount > 0 ? '#4ade80' : '#fb923c',
                            fontWeight: '600'
                          }}>
                            {subsidyAmount > 0 ? `¥${subsidyAmount.toLocaleString()}` : '対象外'}
                          </span>
                        </td>
                        <td style={tableCellStyle}>
                          <span
                            onClick={() => advanceStatus(caseItem)}
                            style={{
                              padding: '4px 12px',
                              borderRadius: '12px',
                              fontSize: '0.85rem',
                              fontWeight: '600',
                              background: statusColor.bgColor,
                              color: statusColor.color,
                              border: `1px solid ${statusColor.color}`,
                              cursor: caseItem.status !== '承認済' && caseItem.status !== '不承認' ? 'pointer' : 'default'
                            }}
                          >
                            {caseItem.status}
                          </span>
                        </td>
                        <td style={tableCellStyle}>{caseItem.sixMonthSalaryDate}</td>
                        <td style={tableCellStyle}>{caseItem.applicationStartDate}</td>
                        <td style={tableCellStyle}>{caseItem.deadlineDate}</td>
                        <td style={tableCellStyle}>
                          <span style={{
                            color: deadlineStatus.color,
                            fontWeight: '600'
                          }}>
                            {deadlineStatus.days >= 0 ? `あと${deadlineStatus.days}日` : `${Math.abs(deadlineStatus.days)}日超過`}
                          </span>
                        </td>
                        <td style={tableCellStyle}>
                          <div style={{
                            maxWidth: '150px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }} title={caseItem.memo}>
                            {caseItem.memo || '-'}
                          </div>
                        </td>
                        <td style={tableCellStyle}>
                          <div style={{display: 'flex', gap: '8px'}}>
                            <button
                              onClick={() => startEdit(caseItem)}
                              style={{
                                padding: '6px 14px',
                                borderRadius: '6px',
                                border: 'none',
                                background: 'rgba(0, 212, 255, 0.2)',
                                color: '#00d4ff',
                                fontSize: '0.85rem',
                                cursor: 'pointer',
                                fontWeight: '500'
                              }}
                            >
                              編集
                            </button>
                            <button
                              onClick={() => deleteCase(caseItem.id)}
                              style={{
                                padding: '6px 14px',
                                borderRadius: '6px',
                                border: 'none',
                                background: 'rgba(239, 68, 68, 0.2)',
                                color: '#ef4444',
                                fontSize: '0.85rem',
                                cursor: 'pointer',
                                fontWeight: '500'
                              }}
                            >
                              削除
                            </button>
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

        {cases.length === 0 && (
          <div style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: '#a8dadc',
            fontSize: '1rem'
          }}>
            登録された案件はまだありません
          </div>
        )}

        {/* 編集モーダル */}
        {editingCase && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <div style={{
              background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
              borderRadius: '16px',
              padding: '35px',
              maxWidth: '600px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              border: '1px solid rgba(0, 212, 255, 0.3)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
              animation: 'slideUp 0.3s ease-out'
            }}>
              <h2 style={{
                fontSize: '1.5rem',
                color: '#00d4ff',
                marginBottom: '25px',
                fontWeight: '600'
              }}>
                案件を編集
              </h2>

              <div style={{
                display: 'grid',
                gap: '20px',
                marginBottom: '25px'
              }}>
                <div>
                  <label style={labelStyle}>会社名</label>
                  <input
                    type="text"
                    value={editingCase.companyName}
                    onChange={(e) => setEditingCase({...editingCase, companyName: e.target.value})}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>対象者名</label>
                  <input
                    type="text"
                    value={editingCase.employeeName}
                    onChange={(e) => setEditingCase({...editingCase, employeeName: e.target.value})}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>転換日</label>
                  <input
                    type="date"
                    value={editingCase.conversionDate}
                    onChange={(e) => setEditingCase({...editingCase, conversionDate: e.target.value})}
                    style={{...inputStyle, colorScheme: 'dark'}}
                  />
                </div>

                <div>
                  <label style={labelStyle}>転換前基本給（円）</label>
                  <input
                    type="number"
                    value={editingCase.beforeSalary}
                    onChange={(e) => setEditingCase({...editingCase, beforeSalary: e.target.value})}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>転換後基本給（円）</label>
                  <input
                    type="number"
                    value={editingCase.afterSalary}
                    onChange={(e) => setEditingCase({...editingCase, afterSalary: e.target.value})}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>給与支払日</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={editingCase.salaryPaymentDay}
                    onChange={(e) => setEditingCase({...editingCase, salaryPaymentDay: e.target.value})}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>給与支払タイプ</label>
                  <select
                    value={editingCase.salaryPaymentType}
                    onChange={(e) => setEditingCase({...editingCase, salaryPaymentType: e.target.value})}
                    style={{...inputStyle, cursor: 'pointer'}}
                  >
                    <option value="current" style={{background: '#16213e'}}>当月払い</option>
                    <option value="next" style={{background: '#16213e'}}>翌月払い</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>ステータス</label>
                  <select
                    value={editingCase.status}
                    onChange={(e) => setEditingCase({...editingCase, status: e.target.value})}
                    style={{...inputStyle, cursor: 'pointer'}}
                  >
                    <option value="未申請" style={{background: '#16213e'}}>未申請</option>
                    <option value="申請中" style={{background: '#16213e'}}>申請中</option>
                    <option value="申請済" style={{background: '#16213e'}}>申請済</option>
                    <option value="承認済" style={{background: '#16213e'}}>承認済</option>
                    <option value="不承認" style={{background: '#16213e'}}>不承認</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>メモ・備考</label>
                  <textarea
                    value={editingCase.memo || ''}
                    onChange={(e) => setEditingCase({...editingCase, memo: e.target.value})}
                    rows={3}
                    style={{...inputStyle, resize: 'vertical', fontFamily: '"Noto Sans JP", sans-serif'}}
                  />
                </div>
              </div>

              <div style={{display: 'flex', gap: '15px'}}>
                <button
                  onClick={saveEdit}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #00d4ff 0%, #0099cc 100%)',
                    color: '#fff',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  保存
                </button>
                <button
                  onClick={cancelEdit}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    background: 'transparent',
                    color: '#e0e0e0',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  キャンセル
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 削除確認ダイアログ */}
        {deleteConfirm && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <div style={{
              background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
              borderRadius: '16px',
              padding: '30px',
              maxWidth: '400px',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
            }}>
              <h3 style={{color: '#ef4444', marginBottom: '20px', fontSize: '1.3rem'}}>⚠️ 削除確認</h3>
              <p style={{color: '#e0e0e0', marginBottom: '25px', lineHeight: '1.6'}}>
                この案件を削除してもよろしいですか？<br/>
                この操作は取り消せません。
              </p>
              <div style={{display: 'flex', gap: '15px'}}>
                <button onClick={confirmDelete} style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}>
                  削除する
                </button>
                <button onClick={cancelDelete} style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  background: 'transparent',
                  color: '#e0e0e0',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}>
                  キャンセル
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600;700&display=swap');
        
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        * {
          box-sizing: border-box;
        }

        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      `}</style>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  color: '#e0e0e0',
  marginBottom: '8px',
  fontSize: '0.9rem',
  fontWeight: '500'
};

const inputFieldStyle = {
  width: '100%',
  padding: '12px 15px',
  borderRadius: '8px',
  border: '1px solid rgba(0, 212, 255, 0.2)',
  background: 'rgba(255, 255, 255, 0.08)',
  color: '#fff',
  fontSize: '1rem',
  transition: 'all 0.3s ease',
  outline: 'none'
};

const inputStyle = {
  width: '100%',
  padding: '12px 15px',
  borderRadius: '8px',
  border: '1px solid rgba(0, 212, 255, 0.2)',
  background: 'rgba(255, 255, 255, 0.08)',
  color: '#fff',
  fontSize: '1rem',
  outline: 'none'
};

const tableHeaderStyle = {
  padding: '15px 12px',
  textAlign: 'left',
  color: '#00d4ff',
  fontWeight: '600',
  fontSize: '0.85rem',
  textTransform: 'uppercase',
  letterSpacing: '0.5px'
};

const tableCellStyle = {
  padding: '15px 12px',
  color: '#e0e0e0',
  whiteSpace: 'nowrap'
};

const buttonStyle = {
  padding: '10px 20px',
  borderRadius: '8px',
  border: 'none',
  color: '#fff',
  fontSize: '0.9rem',
  fontWeight: '600',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  boxShadow: '0 4px 15px rgba(0, 0, 0, 0.3)'
};
