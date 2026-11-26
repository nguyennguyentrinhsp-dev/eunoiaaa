import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  LayoutDashboard,
  Calendar as CalendarIcon,
  CheckSquare,
  GraduationCap,
  Compass,
  FolderKanban,
  BookOpen,
  Target,
  Sparkles,
  Brain,
  FileText,
  Archive,
  Settings,
  Plus,
  Search,
  Upload,
  Check,
  X,
  AlertTriangle,
  ShieldCheck,
  Clock,
  Award,
  TrendingUp,
  Calculator,
  Sliders,
  ChevronRight,
  ChevronDown,
  Menu,
  Sun,
  Moon,
  Trash2,
  Edit3,
  Eye,
  Download,
  RefreshCw,
  Link2,
  CheckCircle2,
  AlertCircle,
  Info,
  Layers,
  Filter,
  ArrowRight,
  Send,
  Paperclip,
  Undo2,
  Database,
  Lock,
  ExternalLink,
  Briefcase,
  Users,
  MapPin,
  Star,
  Bookmark,
  Heart,
  Zap,
  Pin,
  PinOff,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarDays,
  ListTodo,
  Kanban,
  Table2,
  Grid,
  FileCheck2,
  FileWarning,
  Scale,
  Network,
  MessageSquare,
  Bell,
  Copy,
  RotateCcw
} from 'lucide-react';

/**
 * ============================================================================
 * EUNOIA OS — CORE DATA GOVERNANCE, INITIAL HUB K42 SEED & UTILITIES
 * ============================================================================
 * Timezone: Asia/Ho_Chi_Minh (UTC+7)
 * Profile: HUB - Ngành Hệ thống thông tin quản lý (MIS) - CTĐT HTTT & CĐS - K42 (DH42HT02)
 */

const STORAGE_KEY = 'eunoia_os_hub_k42_v1';

// Helper: Format current date/time in Asia/Ho_Chi_Minh
function getHCMNow() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return {
    raw: now,
    formattedFull: formatter.format(now),
    isoDate: isoDateFormatter.format(now), // YYYY-MM-DD
    weekdayIndex: new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })).getDay()
  };
}

// Helper: Add days to YYYY-MM-DD
function addDaysISO(isoDateStr, days) {
  const [y, m, d] = isoDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

// Helper: Simple deterministic string hash for duplicate detection
function computeContentHash(str) {
  let hash = 2166136261;
  const normalized = (str || '').trim().toLowerCase().replace(/\s+/g, ' ');
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 'fnv1a_' + (hash >>> 0).toString(16);
}

// Helper: Exponential Backoff Fetch for Gemini API
async function fetchWithBackoff(url, options, maxRetries = 4) {
  let delay = 1000;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, delay));
          delay *= 2;
          continue;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, delay));
      delay *= 2;
    }
  }
}

// Default HUB Grade Scale (13 tiers from user-provided image — marked NEEDS_VERIFICATION for K42)
const DEFAULT_GRADE_SCALE = [
  { id: 'gs1', min: 9.5, max: 10.0, letter: 'A+', point4: 4.0, label: 'Xuất sắc' },
  { id: 'gs2', min: 9.0, max: 9.49, letter: 'A', point4: 3.7, label: 'Giỏi' },
  { id: 'gs3', min: 8.5, max: 8.99, letter: 'A-', point4: 3.4, label: 'Giỏi' },
  { id: 'gs4', min: 8.0, max: 8.49, letter: 'B+', point4: 3.2, label: 'Khá' },
  { id: 'gs5', min: 7.5, max: 7.99, letter: 'B', point4: 3.0, label: 'Khá' },
  { id: 'gs6', min: 7.0, max: 7.49, letter: 'B-', point4: 2.8, label: 'Khá' },
  { id: 'gs7', min: 6.5, max: 6.99, letter: 'C+', point4: 2.6, label: 'Trung bình' },
  { id: 'gs8', min: 6.0, max: 6.49, letter: 'C', point4: 2.4, label: 'Trung bình' },
  { id: 'gs9', min: 5.5, max: 5.99, letter: 'C-', point4: 2.2, label: 'Trung bình' },
  { id: 'gs10', min: 5.0, max: 5.49, letter: 'D+', point4: 2.0, label: 'Trung bình yếu' },
  { id: 'gs11', min: 4.5, max: 4.99, letter: 'D', point4: 1.8, label: 'Yếu (Đạt)' },
  { id: 'gs12', min: 4.0, max: 4.49, letter: 'D-', point4: 1.6, label: 'Yếu (Đạt)' },
  { id: 'gs13', min: 0.0, max: 3.99, letter: 'F', point4: 0.0, label: 'Không đạt' }
];

function mapScoreToGrade(score10, scale = DEFAULT_GRADE_SCALE) {
  if (score10 === null || score10 === undefined || isNaN(score10)) {
    return { letter: '—', point4: null, label: 'Chưa có điểm' };
  }
  const rounded = Math.round(Number(score10) * 100) / 100;
  const tier = scale.find((t) => rounded >= t.min && rounded <= t.max) || scale[scale.length - 1];
  return { letter: tier.letter, point4: tier.point4, label: tier.label };
}

// Initial HUB MIS K42 Curriculum Courses (Strictly from user prompt catalogue & enrollment counts)
// HK01/2026-2027: 7 courses = 16 credits (REGISTERED)
// HK02/2026-2027: 12 courses = 28 credits (REGISTERED)
// Total registered = 44 credits (REGISTERED, NOT COMPLETED!)
const INITIAL_COURSES = [
  // --- HK01/2026-2027 (7 học phần - 16 TC đăng ký) ---
  {
    code: 'MLM306',
    name: 'Triết học Mác-Lênin',
    credits: 3,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MLM307',
    name: 'Kinh tế chính trị Mác-Lênin',
    credits: 2,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['MLM306'],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MLM308',
    name: 'Chủ nghĩa xã hội khoa học',
    credits: 2,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['MLM307'],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MAE701',
    name: 'Toán kinh tế 1',
    credits: 3,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MES302',
    name: 'Kinh tế học vi mô',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS772',
    name: 'Phát triển năng lực số',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS318',
    name: 'Cơ sở lập trình',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK01/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP HK01/2026-2027 & CTĐT HTTT&CĐS',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },

  // --- HK02/2026-2027 (12 học phần - 28 TC đăng ký) ---
  {
    code: 'MLM309',
    name: 'Lịch sử Đảng Cộng sản Việt Nam',
    credits: 2,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['MLM308'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MLM303',
    name: 'Tư tưởng Hồ Chí Minh',
    credits: 2,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['MLM306'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MAE702',
    name: 'Toán kinh tế 2',
    credits: 3,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['MAE701'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'LAW798',
    name: 'Pháp luật và Thể chế',
    credits: 2,
    block: 'Đại cương',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MES303',
    name: 'Kinh tế học vĩ mô',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['MES302'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ACC301',
    name: 'Nguyên lý kế toán',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'MAG322',
    name: 'Quản trị học',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS304',
    name: 'Hệ thống thông tin quản lý',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['ITS772'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS302',
    name: 'Cơ sở dữ liệu',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['ITS318'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS723',
    name: 'Logic ứng dụng trong kinh doanh',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ENL701',
    name: 'Tiếng Anh chuyên ngành 1',
    credits: 2,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: [],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS326',
    name: 'Lập trình hướng đối tượng',
    credits: 2,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'HK02/2026-2027',
    status: 'REGISTERED',
    prerequisites: ['ITS318'],
    source: 'Hồ sơ ĐKHP & TKB HK02/2026-2027',
    verificationStatus: 'CONFIRMED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },

  // --- Remaining Catalogue Courses (NOT_STARTED / PLANNED) ---
  {
    code: 'FIN730',
    name: 'Phát triển bền vững và Tài chính xanh',
    credits: 3,
    block: 'Đại cương',
    type: 'Tự chọn',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: [],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'FIN303',
    name: 'Tài chính doanh nghiệp',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ACC301'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS709',
    name: 'Mạng máy tính và truyền thông',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: [],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'DIM706',
    name: 'Marketing số',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Tự chọn',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['MAG322'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'INE704',
    name: 'Phương pháp nghiên cứu khoa học',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: [],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'BAF736',
    name: 'Tiền tệ, ngân hàng và công nghệ tài chính',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['MES303'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ENP760',
    name: 'Tiếng Anh chuyên ngành Hệ thống thông tin quản lý 2',
    credits: 3,
    block: 'Cơ sở ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ENL701'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS724',
    name: 'Giải thuật ứng dụng trong kinh doanh',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS318', 'ITS723'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS705',
    name: 'Hệ quản trị cơ sở dữ liệu',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS302'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS711',
    name: 'Phân tích kinh doanh',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS304', 'ITS302'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS307',
    name: 'An toàn bảo mật thông tin',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS709'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS323',
    name: 'Kiểm toán và kiểm soát hệ thống thông tin',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS304', 'ACC301'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS339',
    name: 'Phân tích và thiết kế hệ thống thông tin',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS304', 'ITS302'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS319',
    name: 'Đảm bảo chất lượng và kiểm thử phần mềm',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS326', 'ITS339'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS344',
    name: 'Quản trị dự án hệ thống thông tin',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS339', 'MAG322'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS713',
    name: 'Quản lý quy trình nghiệp vụ',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS304'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS701',
    name: 'Chuyển đổi kinh doanh số',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS304'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'VERIFIED',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS754',
    name: 'Chuyên đề Hệ thống thông tin định hướng (Trùng mã nhiều định hướng)',
    credits: 3,
    block: 'Ngành & Chuyên ngành',
    type: 'Tự chọn',
    semester: 'Kế hoạch',
    status: 'NEEDS_VERIFICATION',
    prerequisites: ['ITS304'],
    source: 'CTĐT HTTT&CĐS — Cảnh báo trùng mã ITS754',
    verificationStatus: 'CONFLICT',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'INT703',
    name: 'Thực tập cuối khóa',
    credits: 3,
    block: 'Thực tập & Tốt nghiệp',
    type: 'Bắt buộc',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS339'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'NEEDS_VERIFICATION',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'REP703',
    name: 'Khóa luận tốt nghiệp ngành HTTTQL',
    credits: 9,
    block: 'Thực tập & Tốt nghiệp',
    type: 'Tốt nghiệp (Phương án A)',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['INE704', 'ITS339'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'NEEDS_VERIFICATION',
    weights: { attendance: 0, group: 0, midterm: 30, final: 70 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS738',
    name: 'Đồ án ngành HTTTQL (Thay thế KLTN 1/3)',
    credits: 3,
    block: 'Thực tập & Tốt nghiệp',
    type: 'Thay thế KLTN (Phương án B)',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS339'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'NEEDS_VERIFICATION',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS729',
    name: 'Phát triển ứng dụng di động (Thay thế KLTN 2/3)',
    credits: 3,
    block: 'Thực tập & Tốt nghiệp',
    type: 'Thay thế KLTN (Phương án B)',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS326'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'NEEDS_VERIFICATION',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  },
  {
    code: 'ITS767',
    name: 'Phân tích dữ liệu truyền thông số và mạng xã hội (Thay thế KLTN 3/3)',
    credits: 3,
    block: 'Thực tập & Tốt nghiệp',
    type: 'Thay thế KLTN (Phương án B)',
    semester: 'Kế hoạch',
    status: 'NOT_STARTED',
    prerequisites: ['ITS711'],
    source: 'CTĐT HTTT&CĐS (Ngành HTTTQL)',
    verificationStatus: 'NEEDS_VERIFICATION',
    weights: { attendance: 10, group: 20, midterm: 20, final: 50 },
    scores: { attendance: null, group: null, midterm: null, final: null }
  }
];

// HUB Conduct Score Criteria (Phiếu đánh giá kết quả rèn luyện sinh viên năm học 2026-2027 - 100 điểm)
const INITIAL_CONDUCT_SECTIONS = [
  {
    id: 'sec_I',
    code: 'I',
    title: 'Ý thức chấp hành pháp luật, nội quy, quy chế của Nhà trường',
    maxPoints: 25,
    criteria: [
      {
        id: 'c_I_1',
        name: 'Chấp hành đầy đủ chủ trương của Đảng, pháp luật Nhà nước & quy định địa phương',
        maxPoints: 10,
        rule: 'Mặc định 10đ nếu không vi phạm; trừ 5-10đ nếu có biên bản nhắc nhở/xử lý.',
        evidenceReq: 'Xác nhận của Khoa/Phòng CTSV (tự động đối chiếu)',
        confirmedPoints: 10,
        pendingPoints: 0,
        status: 'CONFIRMED'
      },
      {
        id: 'c_I_2',
        name: 'Chấp hành nội quy giảng đường, thư viện, ký túc xá, quy chế thi và đóng học phí đúng hạn',
        maxPoints: 10,
        rule: '10đ nếu tuân thủ đầy đủ; trừ 2đ/lần trễ học phí hoặc vi phạm nội quy.',
        evidenceReq: 'Biên lai học phí / Hệ thống quản lý đào tạo HUB',
        confirmedPoints: 10,
        pendingPoints: 0,
        status: 'CONFIRMED'
      },
      {
        id: 'c_I_3',
        name: 'Tham gia đầy đủ tuần sinh hoạt công dân – sinh viên đầu khóa / giữa khóa',
        maxPoints: 5,
        rule: '5đ khi hoàn thành bài thu hoạch đạt yêu cầu.',
        evidenceReq: 'Danh sách điểm danh Sinh hoạt công dân HUB',
        confirmedPoints: 5,
        pendingPoints: 0,
        status: 'CONFIRMED'
      }
    ]
  },
  {
    id: 'sec_II',
    code: 'II',
    title: 'Ý thức và kết quả học tập, nghiên cứu khoa học',
    maxPoints: 20,
    criteria: [
      {
        id: 'c_II_1',
        name: 'Kết quả học tập học kỳ (theo xếp loại GPA)',
        maxPoints: 10,
        rule: 'Xuất sắc: 10đ | Giỏi: 8đ | Khá: 6đ | Trung bình: 4đ | Yếu/Kém: 0đ',
        evidenceReq: 'Bảng điểm học kỳ chính thức trên Cổng thông tin HUB',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'NEEDS_VERIFICATION'
      },
      {
        id: 'c_II_2',
        name: 'Tham gia cuộc thi học thuật, Olympic các môn học, khởi nghiệp sáng tạo',
        maxPoints: 5,
        rule: 'Cấp Khoa/CLB: +2đ | Cấp Trường: +3đ | Cấp Tỉnh/Thành trở lên: +5đ (có giải cộng tối đa khung)',
        evidenceReq: 'Giấy chứng nhận / Quyết định công nhận giải thưởng',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      },
      {
        id: 'c_II_3',
        name: 'Nghiên cứu khoa học sinh viên, hội thảo khoa học, tọa đàm, bài báo khoa học',
        maxPoints: 5,
        rule: 'Tham dự hội thảo/tọa đàm: +1đ/lần (tối đa 2đ) | Đề tài NCKH / Bài báo: +3đ đến +5đ',
        evidenceReq: 'Giấy xác nhận tham dự / Minh chứng bài báo / Quyết định nghiệm thu',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      }
    ]
  },
  {
    id: 'sec_III',
    code: 'III',
    title: 'Tham gia hoạt động chính trị, xã hội, văn hóa, văn nghệ, thể thao',
    maxPoints: 20,
    criteria: [
      {
        id: 'c_III_1',
        name: 'Tham gia hoạt động do Đoàn Thanh niên – Hội Sinh viên Trường/Khoa tổ chức',
        maxPoints: 10,
        rule: 'Cộng 2đ/hoạt động có xác nhận tham gia đầy đủ (tối đa 10đ).',
        evidenceReq: 'Danh sách xác nhận Đoàn – Hội / QR điểm danh',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      },
      {
        id: 'c_III_2',
        name: 'Thành viên tích cực hoặc Cộng tác viên CLB / Đội / Nhóm trực thuộc HUB',
        maxPoints: 5,
        rule: 'Cộng tác viên: +2đ | Thành viên CLB tích cực được BCN xác nhận: +5đ',
        evidenceReq: 'Danh sách đánh giá cuối kỳ của Ban Chủ nhiệm CLB',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      },
      {
        id: 'c_III_3',
        name: 'Tham gia hoạt động văn hóa, văn nghệ, thể dục thể thao các cấp',
        maxPoints: 5,
        rule: 'Cấp Khoa/Trường: +2đ | Cấp Thành phố/Toàn quốc: +5đ',
        evidenceReq: 'Giấy chứng nhận / Xác nhận của BTC',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      }
    ]
  },
  {
    id: 'sec_IV',
    code: 'IV',
    title: 'Ý thức công dân trong quan hệ cộng đồng và hoạt động tình nguyện',
    maxPoints: 15,
    criteria: [
      {
        id: 'c_IV_1',
        name: 'Tham gia hoạt động tình nguyện (Xuân tình nguyện, Mùa hè xanh, Tiếp sức mùa thi, cộng đồng)',
        maxPoints: 8,
        rule: 'Tình nguyện trong trường: +3đ/chiến dịch | Ngoài trường: cần chữ ký người có thẩm quyền & dấu tròn đơn vị (+4đ đến +8đ)',
        evidenceReq: 'Giấy xác nhận (Hoạt động ngoài Trường bắt buộc có dấu tròn & chữ ký thẩm quyền)',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      },
      {
        id: 'c_IV_2',
        name: 'Hiến máu tình nguyện, hiến tóc hoặc hoạt động nhân đạo được công nhận',
        maxPoints: 7,
        rule: 'Hiến máu tình nguyện: +5đ/lần | Hiến tóc / Hoạt động nhân đạo có chứng nhận: +3đ đến +7đ',
        evidenceReq: 'Giấy chứng nhận Hiến máu tình nguyện / Chứng nhận đơn vị tổ chức',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      }
    ]
  },
  {
    id: 'sec_V',
    code: 'V',
    title: 'Ý thức và kết quả tham gia công tác cán bộ lớp, đoàn thể và thành tích đặc biệt',
    maxPoints: 20,
    criteria: [
      {
        id: 'c_V_1',
        name: 'Ban Cán sự lớp (DH42HT02), Ban Chấp hành Chi đoàn, Chi hội, BCN CLB/Đội/Nhóm',
        maxPoints: 10,
        rule: 'Hoàn thành nhiệm vụ được Khoa/Đoàn-Hội đánh giá: +6đ đến +10đ',
        evidenceReq: 'Quyết định bổ nhiệm & Bảng đánh giá cuối năm học',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      },
      {
        id: 'c_V_2',
        name: 'Ban Tổ chức (BTC) sự kiện cấp Khoa, Trường hoặc cộng đồng',
        maxPoints: 5,
        rule: 'Thành viên BTC cấp Khoa/CLB: +2đ | Trưởng/Phó BTC hoặc BTC cấp Trường: +4đ đến +5đ',
        evidenceReq: 'Quyết định thành lập BTC / Giấy xác nhận hoàn thành nhiệm vụ BTC',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      },
      {
        id: 'c_V_3',
        name: 'Đạt danh hiệu Sinh viên 5 tốt, Thanh niên tiên tiến làm theo lời Bác, khen thưởng đặc biệt',
        maxPoints: 5,
        rule: 'Cấp Khoa/Trường: +3đ | Cấp Thành/Trung ương: +5đ',
        evidenceReq: 'Giấy khen / Quyết định khen thưởng',
        confirmedPoints: 0,
        pendingPoints: 0,
        status: 'OPEN'
      }
    ]
  }
];

// Initial Seeded Documents (Part 28)
const INITIAL_DOCUMENTS = [
  {
    id: 'doc_ctdt_k42',
    title: 'CHƯƠNG TRÌNH ĐÀO TẠO HTTT VÀ CHUYỂN ĐỔI SỐ (NGÀNH HỆ THỐNG TT QUẢN LÝ)',
    issuingOrg: 'Trường Đại học Ngân hàng TP. Hồ Chí Minh (HUB)',
    docType: 'CTĐT Chính thức',
    cohort: 'K42',
    issueDate: '2026-08-15',
    verificationStatus: 'NEEDS_VERIFICATION',
    summary: 'Tổng 123 tín chỉ (96 TC bắt buộc + 27 TC tự chọn tối thiểu). Phát hiện 3 điểm cần đối chiếu: trùng mã ITS754 nhiều định hướng, lặp STT 27c, và tổng nhóm tự chọn chưa khớp 27 TC.',
    tags: ['CTĐT', 'MIS', 'K42', '123 Tín chỉ']
  },
  {
    id: 'doc_tkb_hk01',
    title: 'Thời khóa biểu & Hồ sơ ĐKHP HK01/2026–2027 (Lớp DH42HT02)',
    issuingOrg: 'Phòng Quản lý Đào tạo — HUB',
    docType: 'Thời khóa biểu / ĐKHP',
    cohort: 'K42',
    issueDate: '2026-09-01',
    verificationStatus: 'CONFIRMED',
    summary: 'Xác nhận đăng ký 7 học phần với tổng 16 tín chỉ trong HK01/2026–2027 (Trạng thái: REGISTERED).',
    tags: ['TKB', 'HK01/2026-2027', '16 TC']
  },
  {
    id: 'doc_tkb_hk02',
    title: 'Thời khóa biểu & File Excel Lịch giảng – Lịch thi HK02/2026–2027',
    issuingOrg: 'Phòng Quản lý Đào tạo — HUB',
    docType: 'Thời khóa biểu & Lịch thi',
    cohort: 'K42',
    issueDate: '2026-11-10',
    verificationStatus: 'CONFIRMED',
    summary: 'Xác nhận đăng ký 12 học phần (28 tín chỉ). Bao gồm lịch giảng cố định theo tuần và sheet lịch thi dự kiến (chưa chuyển thành lịch thi chính thức).',
    tags: ['TKB', 'HK02/2026-2027', '28 TC', 'Lịch thi dự kiến']
  },
  {
    id: 'doc_drl_2627',
    title: 'Phiếu đánh giá kết quả rèn luyện sinh viên năm học 2026–2027',
    issuingOrg: 'Phòng Công tác Sinh viên — HUB',
    docType: 'Quy định Điểm rèn luyện',
    cohort: 'K42',
    issueDate: '2026-09-10',
    verificationStatus: 'VERIFIED',
    summary: 'Khung 5 nhóm tiêu chí tổng 100 điểm (I: 25đ, II: 20đ, III: 20đ, IV: 15đ, V: 20đ). Hoạt động ngoài Trường yêu cầu chữ ký thẩm quyền và dấu tròn đơn vị.',
    tags: ['Điểm rèn luyện', '2026-2027', '100 điểm']
  },
  {
    id: 'doc_gradescale',
    title: 'Bảng quy đổi điểm hệ 10, điểm chữ và hệ 4 (Ảnh tài liệu sinh viên cung cấp)',
    issuingOrg: 'Nguồn tài liệu sinh viên tải lên (Cần đối chiếu quy chế K42)',
    docType: 'Thang điểm quy đổi',
    cohort: 'K42 (Cần xác minh)',
    issueDate: '2026-09-15',
    verificationStatus: 'NEEDS_VERIFICATION',
    summary: 'Thang 13 mức từ A+ (9.5–10.0 -> 4.0) đến F (<4.0 -> 0.0). Lưu trạng thái NEEDS_VERIFICATION cho đến khi đối chiếu quy chế đào tạo chính thức áp dụng cho K42.',
    tags: ['Thang điểm', 'GPA', 'NEEDS_VERIFICATION']
  }
];

// Initial Validation Issues (Part 7.2)
const INITIAL_VALIDATION_ISSUES = [
  {
    id: 'val_1',
    severity: 'CONFLICT',
    title: 'Trùng lặp mã học phần ITS754 trong nhiều định hướng chuyên ngành',
    source: 'CTĐT HTTT và Chuyển đổi số',
    detail: 'Mã học phần ITS754 xuất hiện tại nhiều nhánh định hướng khác nhau trong bảng chương trình đào tạo. Cần đối chiếu đề cương chi tiết K42 để xác định tên môn chính xác từng định hướng.',
    resolved: false
  },
  {
    id: 'val_2',
    severity: 'NEEDS_REVIEW',
    title: 'Số thứ tự 27c xuất hiện lặp lại trong bảng CTĐT',
    source: 'CTĐT HTTT và Chuyển đổi số',
    detail: 'Phát hiện lỗi đánh số thứ tự 27c lặp lại trong danh mục học phần. Hệ thống giữ nguyên dữ liệu gốc và không tự động sửa số thứ tự.',
    resolved: false
  },
  {
    id: 'val_3',
    severity: 'NEEDS_VERIFICATION',
    title: 'Tổng 27 tín chỉ tự chọn tối thiểu chưa khớp hoàn toàn các nhóm tự chọn hiển thị',
    source: 'CTĐT HTTT và Chuyển đổi số',
    detail: 'CTĐT ghi tổng 123 TC (96 TC bắt buộc + 27 TC tự chọn tối thiểu), nhưng tổng các nhóm học phần tự chọn nhìn thấy trong bảng chưa giải thích đủ 27 TC. Chưa dùng làm căn cứ kết luận tốt nghiệp.',
    resolved: false
  },
  {
    id: 'val_4',
    severity: 'NEEDS_VERIFICATION',
    title: 'Thang quy đổi điểm 13 bậc (A+ = 9.5–10.0) chờ xác minh quy chế K42',
    source: 'Ảnh bảng quy đổi điểm sinh viên cung cấp',
    detail: 'Cần đối chiếu Sổ tay sinh viên / Quy chế đào tạo đại học chính quy áp dụng cho Khóa K42 tại HUB trước khi khóa công thức GPA chính thức.',
    resolved: false
  }
];

function createInitialState() {
  const { isoDate } = getHCMNow();
  const tomorrow = addDaysISO(isoDate, 1);
  const in3Days = addDaysISO(isoDate, 3);
  const in5Days = addDaysISO(isoDate, 5);
  const in7Days = addDaysISO(isoDate, 7);
  const in14Days = addDaysISO(isoDate, 14);

  return {
    meta: {
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      timezone: 'Asia/Ho_Chi_Minh'
    },
    profile: {
      fullName: 'Sinh viên MIS K42',
      studentId: 'DH42HT02-MIS',
      university: 'Trường Đại học Ngân hàng TP. Hồ Chí Minh (HUB)',
      major: 'Hệ thống thông tin quản lý (MIS)',
      program: 'Hệ thống thông tin và chuyển đổi số',
      cohort: 'K42',
      className: 'DH42HT02',
      location: 'TP. Hồ Chí Minh, Việt Nam',
      timezone: 'Asia/Ho_Chi_Minh',
      interests: [
        'Product Management',
        'Business Analytics',
        'Data Analytics',
        'Business Intelligence',
        'Fintech',
        'Artificial Intelligence',
        'Digital Transformation',
        'Enterprise Systems & ERP',
        'Innovation & Entrepreneurship',
        'Social Impact'
      ]
    },
    preferences: {
      theme: 'light',
      sidebarCollapsed: false,
      pinnedNav: ['dashboard', 'calendar', 'tasks', 'academic', 'ai-planner', 'opportunities'],
      navOrder: [
        'dashboard',
        'calendar',
        'tasks',
        'academic',
        'opportunities',
        'projects',
        'journal',
        'goals',
        'ai-planner',
        'knowledge',
        'documents',
        'archive',
        'settings'
      ],
      visibleWidgets: [
        'daily_focus',
        'today_schedule',
        'academic_snapshot',
        'upcoming_deadlines',
        'conduct_snapshot',
        'opportunity_alerts',
        'project_progress',
        'workload_forecast'
      ],
      workHoursStart: '07:30',
      workHoursEnd: '22:00',
      quietHoursStart: '23:00',
      quietHoursEnd: '06:30'
    },
    courses: INITIAL_COURSES,
    gradeScale: DEFAULT_GRADE_SCALE,
    gradeScaleVerification: 'NEEDS_VERIFICATION',
    validationIssues: INITIAL_VALIDATION_ISSUES,
    events: [
      {
        id: 'evt_1',
        title: 'ITS304 — Hệ thống thông tin quản lý',
        description: 'Lịch học cố định theo tuần (Lớp DH42HT02)',
        date: isoDate,
        startTime: '07:30',
        endTime: '11:35',
        location: 'Cơ sở Thủ Đức - Giảng đường B204',
        category: 'University',
        priority: 'High',
        status: 'CONFIRMED',
        isFixed: true,
        recurrence: 'Hằng tuần',
        courseCode: 'ITS304',
        projectId: null,
        source: 'TKB HK02/2026-2027 (HUB)',
        verificationStatus: 'CONFIRMED'
      },
      {
        id: 'evt_2',
        title: 'MAE702 — Toán kinh tế 2',
        description: 'Ca chiều cố định (13:00 – 17:05)',
        date: isoDate,
        startTime: '13:00',
        endTime: '17:05',
        location: 'Cơ sở Thủ Đức - Giảng đường A102',
        category: 'University',
        priority: 'High',
        status: 'CONFIRMED',
        isFixed: true,
        recurrence: 'Hằng tuần',
        courseCode: 'MAE702',
        projectId: null,
        source: 'TKB HK02/2026-2027 (HUB)',
        verificationStatus: 'CONFIRMED'
      },
      {
        id: 'evt_3',
        title: 'Sprint Sync — GEN.IMPACT Proposal',
        description: 'Rà soát khung giải pháp dữ liệu & tác động xã hội trước hạn nộp vòng 1',
        date: isoDate,
        startTime: '19:30',
        endTime: '21:00',
        location: 'Google Meet (Online)',
        category: 'Project',
        priority: 'High',
        status: 'CONFIRMED',
        isFixed: false,
        recurrence: 'Không lặp',
        courseCode: null,
        projectId: 'proj_genimpact',
        source: 'Tạo thủ công bởi người dùng',
        verificationStatus: 'CONFIRMED'
      },
      {
        id: 'evt_4',
        title: 'ITS302 — Cơ sở dữ liệu (Thực hành SQL & ERD)',
        description: 'Lịch học cố định theo tuần',
        date: tomorrow,
        startTime: '07:30',
        endTime: '11:35',
        location: 'Phòng Máy tính PM03 - Thủ Đức',
        category: 'University',
        priority: 'High',
        status: 'CONFIRMED',
        isFixed: true,
        recurrence: 'Hằng tuần',
        courseCode: 'ITS302',
        projectId: null,
        source: 'TKB HK02/2026-2027 (HUB)',
        verificationStatus: 'CONFIRMED'
      },
      {
        id: 'evt_5',
        title: 'ENL701 — Tiếng Anh chuyên ngành 1',
        description: 'Thảo luận thuật ngữ MIS & Enterprise Systems',
        date: addDaysISO(isoDate, 2),
        startTime: '13:00',
        endTime: '16:15',
        location: 'Cơ sở Hàm Nghi - P.402',
        category: 'University',
        priority: 'Medium',
        status: 'CONFIRMED',
        isFixed: true,
        recurrence: 'Hằng tuần',
        courseCode: 'ENL701',
        projectId: null,
        source: 'TKB HK02/2026-2027 (HUB)',
        verificationStatus: 'CONFIRMED'
      },
      {
        id: 'evt_6',
        title: 'Dự kiến thi KTHP — ACC301 Nguyên lý kế toán',
        description: 'Trích xuất từ sheet Lịch thi dự kiến HK02/2026-2027 (Chưa chính thức)',
        date: in14Days,
        startTime: '08:00',
        endTime: '09:30',
        location: 'Chờ thông báo phòng thi chính thức',
        category: 'Exam',
        priority: 'High',
        status: 'PRELIMINARY',
        isFixed: true,
        recurrence: 'Một lần',
        courseCode: 'ACC301',
        projectId: null,
        source: 'Excel Lịch giảng & Lịch thi HK02 (Sheet Dự kiến)',
        verificationStatus: 'NEEDS_VERIFICATION'
      }
    ],
    exams: [
      {
        id: 'ex_1',
        courseCode: 'ACC301',
        courseName: 'Nguyên lý kế toán',
        examDate: in14Days,
        session: 'Ca 1 (Sáng)',
        startTime: '08:00',
        endTime: '09:30',
        room: 'Chờ phân phòng',
        campus: 'Thủ Đức',
        format: 'Tự luận / Trắc nghiệm',
        status: 'Preliminary',
        sourceDoc: 'Excel Lịch giảng & Lịch thi HK02/2026-2027',
        verificationStatus: 'NEEDS_VERIFICATION'
      },
      {
        id: 'ex_2',
        courseCode: 'ITS304',
        courseName: 'Hệ thống thông tin quản lý',
        examDate: addDaysISO(isoDate, 17),
        session: 'Ca 2 (Chiều)',
        startTime: '13:30',
        endTime: '15:00',
        room: 'Chờ phân phòng',
        campus: 'Thủ Đức',
        format: 'Vấn đáp / Đề án + Trắc nghiệm',
        status: 'Preliminary',
        sourceDoc: 'Excel Lịch giảng & Lịch thi HK02/2026-2027',
        verificationStatus: 'NEEDS_VERIFICATION'
      },
      {
        id: 'ex_3',
        courseCode: 'ITS302',
        courseName: 'Cơ sở dữ liệu',
        examDate: addDaysISO(isoDate, 20),
        session: 'Ca 1 (Sáng)',
        startTime: '08:00',
        endTime: '09:30',
        room: 'Phòng máy tính (Dự kiến)',
        campus: 'Thủ Đức',
        format: 'Thực hành SQL trên máy',
        status: 'Preliminary',
        sourceDoc: 'Excel Lịch giảng & Lịch thi HK02/2026-2027',
        verificationStatus: 'NEEDS_VERIFICATION'
      }
    ],
    tasks: [
      {
        id: 'tsk_1',
        title: 'Hoàn thiện cấu trúc dữ liệu & Problem Statement cho Proposal GEN.IMPACT',
        description: 'Tổng hợp số liệu thực tế, xác định KPI tác động xã hội và giải pháp chuyển đổi số.',
        category: 'Project',
        priority: 'Urgent',
        deadline: in3Days,
        estimatedMinutes: 120,
        status: 'In Progress',
        courseCode: null,
        projectId: 'proj_genimpact',
        scheduledSlot: null,
        subtasks: [
          { id: 'st_1', text: 'Phân tích Pain Points người dùng mục tiêu', done: true },
          { id: 'st_2', text: 'Thiết kế kiến trúc dữ liệu & luồng vận hành MVP', done: false },
          { id: 'st_3', text: 'Rà soát tiêu chí chấm điểm vòng sơ loại', done: false }
        ]
      },
      {
        id: 'tsk_2',
        title: 'Thiết kế lược đồ ERD chuẩn hóa 3NF — Bài tập nhóm ITS302',
        description: 'Vẽ ERD cho hệ thống quản lý tín dụng ngân hàng số và viết script DDL SQL.',
        category: 'University',
        priority: 'High',
        deadline: in5Days,
        estimatedMinutes: 90,
        status: 'Todo',
        courseCode: 'ITS302',
        projectId: 'proj_mis_lab',
        scheduledSlot: null,
        subtasks: [
          { id: 'st_4', text: 'Xác định thực thể & khóa ngoại', done: true },
          { id: 'st_5', text: 'Kiểm tra chuẩn 3NF và xuất file SQL', done: false }
        ]
      },
      {
        id: 'tsk_3',
        title: 'Giải bộ bài tập Tối ưu tuyến tính — MAE702 Toán kinh tế 2',
        description: 'Hoàn thành 6 bài tập chương Quy hoạch tuyến tính trước buổi học tuần tới.',
        category: 'University',
        priority: 'High',
        deadline: in7Days,
        estimatedMinutes: 90,
        status: 'Todo',
        courseCode: 'MAE702',
        projectId: null,
        scheduledSlot: null,
        subtasks: []
      },
      {
        id: 'tsk_4',
        title: 'Đối chiếu Sổ tay sinh viên K42 HUB về thang điểm & chuẩn đầu ra Ngoại ngữ/Tin học',
        description: 'Xác minh thang điểm 13 bậc và điều kiện chứng chỉ tiếng Anh đầu ra cho K42.',
        category: 'Academic Governance',
        priority: 'Medium',
        deadline: in7Days,
        estimatedMinutes: 45,
        status: 'Todo',
        courseCode: null,
        projectId: null,
        scheduledSlot: null,
        subtasks: []
      },
      {
        id: 'tsk_5',
        title: 'Cập nhật Case Study Product Management & Fintech lên Notion/Portfolio',
        description: 'Viết bài phân tích luồng thanh toán QR & Open Banking tại Việt Nam.',
        category: 'Career',
        priority: 'Medium',
        deadline: in14Days,
        estimatedMinutes: 120,
        status: 'Backlog',
        courseCode: null,
        projectId: 'proj_branding',
        scheduledSlot: null,
        subtasks: []
      }
    ],
    projects: [
      {
        id: 'proj_genimpact',
        title: 'GEN.IMPACT Innovation Proposal',
        category: 'Competition & Social Impact',
        objective: 'Xây dựng giải pháp công nghệ dữ liệu tạo tác động xã hội bền vững, tiến vào vòng Chung kết.',
        status: 'Active',
        deadline: in14Days,
        riskLevel: 'Medium',
        members: ['Bạn (Product & Data Lead)', 'Minh Anh (Business Strategy)', 'Hoàng Nam (Tech Architect)'],
        milestones: [
          { id: 'ms_1', title: 'Chốt đề bài & Nghiên cứu thị trường', dueDate: isoDate, completed: true },
          { id: 'ms_2', title: 'Nộp bản Proposal hoàn chỉnh Vòng 1', dueDate: in5Days, completed: false },
          { id: 'ms_3', title: 'Xây dựng Prototype & Pitch Deck', dueDate: in14Days, completed: false }
        ]
      },
      {
        id: 'proj_mis_lab',
        title: 'HUB MIS Core Systems Lab (HK02)',
        category: 'Academic Excellence',
        objective: 'Đạt điểm A/A+ các học phần nền tảng MIS (ITS304, ITS302, ITS326) và xây dựng bộ đồ án mẫu.',
        status: 'Active',
        deadline: addDaysISO(isoDate, 45),
        riskLevel: 'Low',
        members: ['Nhóm thực hành DH42HT02'],
        milestones: [
          { id: 'ms_4', title: 'Hoàn thành mô hình hóa quy trình BPMN (ITS304)', dueDate: in7Days, completed: false },
          { id: 'ms_5', title: 'Bảo vệ đồ án Cơ sở dữ liệu (ITS302)', dueDate: addDaysISO(isoDate, 30), completed: false }
        ]
      },
      {
        id: 'proj_branding',
        title: 'Product & Data Analytics Portfolio 2026',
        category: 'Career Development',
        objective: 'Tích lũy 3 case study thực tế về Business Analytics, Fintech và ERP phục vụ thực tập.',
        status: 'Active',
        deadline: addDaysISO(isoDate, 60),
        riskLevel: 'Low',
        members: ['Cá nhân'],
        milestones: [
          { id: 'ms_6', title: 'Case Study #1: Fintech Open Banking', dueDate: in14Days, completed: false }
        ]
      }
    ],
    opportunities: [
      {
        id: 'opp_1',
        title: 'GEN.IMPACT — Youth Social Innovation & Digital Challenge 2026',
        category: 'Social Impact & Innovation',
        organizer: 'Youth Innovation Hub & Đối tác doanh nghiệp',
        format: 'Đội 3–4 thành viên (Hybrid - TP.HCM)',
        deadline: in5Days,
        cost: 'Miễn phí',
        award: 'Giải Nhất 30.000.000 VNĐ + Học bổng ươm tạo',
        skills: ['Product Management', 'Data Analytics', 'Business Model', 'Pitching'],
        officialUrl: 'https://ybox.vn',
        status: 'Closing Soon',
        verificationStatus: 'VERIFIED',
        fitScore: 95,
        tier: 'Apply Now',
        aiReason: 'Trùng khớp trực tiếp với dự án GEN.IMPACT đang triển khai và định hướng Product + Social Impact.'
      },
      {
        id: 'opp_2',
        title: 'Vietnam Fintech & Data Analytics Hackathon 2026',
        category: 'Fintech & Data Analytics',
        organizer: 'Cộng đồng Fintech & Ngân hàng số Việt Nam',
        format: 'Đội 2–5 thành viên (TP.HCM)',
        deadline: in14Days,
        cost: 'Miễn phí',
        award: 'Tổng giải thưởng 100.000.000 VNĐ + Fast-track Internship',
        skills: ['Fintech', 'Business Intelligence', 'SQL', 'AI in Business'],
        officialUrl: 'https://devpost.com',
        status: 'Open',
        verificationStatus: 'VERIFIED',
        fitScore: 92,
        tier: 'Apply Now',
        aiReason: 'Tận dụng lợi thế nền tảng Ngân hàng – Tài chính của HUB cùng kỹ năng CSDL (ITS302) và Phân tích kinh doanh.'
      },
      {
        id: 'opp_3',
        title: 'HUB Academic Research & Student Scientific Conference 2026–2027',
        category: 'Research & Development',
        organizer: 'Trường Đại học Ngân hàng TP.HCM (HUB)',
        format: 'Cá nhân / Nhóm tối đa 3 SV',
        deadline: addDaysISO(isoDate, 25),
        cost: 'Miễn phí',
        award: 'Cộng tối đa 5đ ĐRL Mục II + Kỷ yếu khoa học + Học bổng NCKH',
        skills: ['Research', 'Data Management', 'Digital Transformation'],
        officialUrl: 'https://hub.edu.vn',
        status: 'Open',
        verificationStatus: 'VERIFIED',
        fitScore: 89,
        tier: 'Apply Now',
        aiReason: 'Gia tăng giá trị học thuật, chuẩn bị nền tảng cho Khóa luận REP703 và cộng điểm rèn luyện chính thức.'
      },
      {
        id: 'opp_4',
        title: 'ERP & Enterprise Digital Transformation Case Competition',
        category: 'ERP & Digital Transformation',
        organizer: 'Hiệp hội Doanh nghiệp & Đối tác SAP/Odoo',
        format: 'Đội 4 thành viên (Online + Chung kết TP.HCM)',
        deadline: addDaysISO(isoDate, 32),
        cost: 'Miễn phí',
        award: 'Chứng chỉ chuyên ngành ERP + Cơ hội thực tập tư vấn',
        skills: ['ERP', 'Enterprise Systems', 'Business Process'],
        officialUrl: 'https://linkedin.com',
        status: 'Open',
        verificationStatus: 'NEEDS_VERIFICATION',
        fitScore: 84,
        tier: 'Worth Exploring',
        aiReason: 'Phù hợp định hướng Enterprise Systems & BPMN, cần xác minh thêm thể lệ đối tượng năm 2.'
      }
    ],
    conductSections: INITIAL_CONDUCT_SECTIONS,
    conductActivities: [
      {
        id: 'act_1',
        name: 'Tuần Sinh hoạt công dân – Sinh viên đầu năm học 2026–2027',
        organizer: 'Phòng Công tác Sinh viên — HUB',
        date: '2026-09-12',
        category: 'Chính trị - Nội quy',
        role: 'Sinh viên tham dự',
        level: 'Cấp Trường',
        isExternal: false,
        hasStampAndSignature: true,
        criterionId: 'c_I_3',
        proposedPoints: 5,
        status: 'CONFIRMED',
        evidenceNote: 'Danh sách điểm danh chính thức trên hệ thống HUB'
      }
    ],
    certificates: [
      {
        id: 'cert_eng',
        name: 'Chuẩn đầu ra Ngoại ngữ (Tiếng Anh bậc 3/6 hoặc IELTS/TOEIC tương đương)',
        type: 'English Graduation Requirement',
        issuer: 'Trung tâm Ngoại ngữ – Tin học HUB / Tổ chức khảo thí quốc tế',
        requiredLevel: 'Cần đối chiếu quy định chính thức áp dụng cho K42',
        status: 'NEEDS_VERIFICATION',
        expiryDate: null,
        notes: 'Chưa tự động áp dụng ngưỡng của K41. Cần tải lên thông báo chuẩn đầu ra Ngoại ngữ K42 để xác minh.'
      },
      {
        id: 'cert_it',
        name: 'Chứng chỉ Ứng dụng Công nghệ Thông tin (Tin học đầu ra)',
        type: 'IT Graduation Requirement',
        issuer: 'Trường Đại học Ngân hàng TP.HCM / Bộ GD&ĐT',
        requiredLevel: 'Chuẩn kỹ năng sử dụng CNTT cơ bản / nâng cao theo quy chế K42',
        status: 'NEEDS_VERIFICATION',
        expiryDate: null,
        notes: 'Kiểm tra quy định miễn giảm hoặc thi chứng chỉ CNTT đối với sinh viên ngành MIS K42.'
      },
      {
        id: 'cert_hub_ai',
        name: 'HUB AI Higher Education Certificate (Chứng chỉ Giáo dục Đại học về AI)',
        type: 'HUB AI Certificate',
        issuer: 'Trường Đại học Ngân hàng TP.HCM (HUB)',
        requiredLevel: 'Chương trình đào tạo chứng chỉ giáo dục đại học AI (khác chứng chỉ hoàn thành khóa ngắn hạn)',
        status: 'NEEDS_VERIFICATION',
        expiryDate: null,
        notes: 'Theo dõi thông báo mở lớp, số tín chỉ tích hợp, điều kiện đăng ký và học phí chính thức từ HUB.'
      }
    ],
    documents: INITIAL_DOCUMENTS,
    journalEntries: [
      {
        id: 'jrn_1',
        date: isoDate,
        type: 'Daily Log',
        mood: 'Tập trung',
        highlights: 'Hoàn thành cấu trúc Eunoia OS cho học kỳ 2 năm học 2026–2027 và chốt khung đề tài GEN.IMPACT.',
        reflection: 'Việc tách bạch rõ ràng giữa học phần ĐÃ ĐĂNG KÝ (44 TC) và ĐÃ TÍCH LŨY giúp tránh ảo giác tiến độ và lập kế hoạch ôn thi thực tế hơn.',
        lessonsLearned: 'Luôn kiểm tra nguồn văn bản và khóa áp dụng (K42 vs K41) trước khi đưa ra quyết định học vụ.'
      }
    ],
    journalCollections: [
      {
        id: 'col_1',
        title: 'Sách & Tài liệu chuyên ngành MIS / Product',
        items: [
          'Inspired — Marty Cagan (Product Management)',
          'Designing Data-Intensive Applications — Martin Kleppmann',
          'Business Process Management (BPMN 2.0) — Thực hành ITS304'
        ]
      },
      {
        id: 'col_2',
        title: 'Ý tưởng Nghiên cứu & Dự án Fintech',
        items: [
          'Ứng dụng AI giải thích được (XAI) trong chấm điểm tín dụng vi mô cho sinh viên',
          'Hệ thống cảnh báo sớm rủi ro học vụ dựa trên dữ liệu hành vi học tập'
        ]
      }
    ],
    goals: [
      {
        id: 'goal_1',
        title: 'Duy trì GPA tích lũy mục tiêu >= 3.40 (Loại Giỏi) tại HUB',
        category: 'Academic Goals',
        progress: 25,
        targetDate: '2027-07-30',
        milestones: [
          'Hoàn thành trọn vẹn 16 TC HK01 & 28 TC HK02 không nợ môn',
          'Đạt điểm A/A+ nhóm môn cơ sở ngành MIS (ITS304, ITS302, ITS326)'
        ]
      },
      {
        id: 'goal_2',
        title: 'Đạt Điểm Rèn Luyện năm học 2026–2027 từ 85đ trở lên (Loại Tốt/Xuất sắc)',
        category: 'Personal & Leadership',
        progress: 30,
        targetDate: '2027-06-30',
        milestones: [
          'Tham gia ít nhất 1 cuộc thi học thuật / NCKH cấp Trường',
          'Lưu trữ đầy đủ minh chứng có dấu tròn & chữ ký thẩm quyền'
        ]
      },
      {
        id: 'goal_3',
        title: 'Xây dựng nền tảng Product Management & Business Analytics thực chiến',
        category: 'Career Goals',
        progress: 40,
        targetDate: '2027-08-30',
        milestones: [
          'Hoàn thành Proposal & Prototype GEN.IMPACT',
          'Thành thạo SQL, ERD, BPMN và BI Dashboard'
        ]
      }
    ],
    habits: [
      {
        id: 'hab_1',
        name: 'Deep Work 90 phút cho MIS / Dự án trọng tâm',
        frequency: 'Daily',
        completedDates: [addDaysISO(isoDate, -2), addDaysISO(isoDate, -1)],
        targetPerWeek: 5
      },
      {
        id: 'hab_2',
        name: 'Rà soát lịch ngày & 3 việc ưu tiên (Daily Focus)',
        frequency: 'Daily',
        completedDates: [addDaysISO(isoDate, -1), isoDate],
        targetPerWeek: 7
      },
      {
        id: 'hab_3',
        name: 'Đọc tài liệu chuyên ngành / Tin tức Fintech & AI',
        frequency: 'Weekly',
        completedDates: [isoDate],
        targetPerWeek: 4
      }
    ],
    knowledgeNotes: [
      {
        id: 'kn_1',
        title: 'Tổng quan Kiến trúc Hệ thống Thông tin Quản lý (ITS304)',
        tag: 'ITS304',
        sourceType: 'User Note',
        linkedType: 'Course',
        linkedId: 'ITS304',
        updatedAt: isoDate,
        content: 'Hệ thống thông tin quản lý kết hợp Con người, Quy trình nghiệp vụ (BPMN) và Công nghệ dữ liệu để hỗ trợ ra quyết định cấp tác nghiệp, chiến thuật và chiến lược trong doanh nghiệp & ngân hàng số.'
      },
      {
        id: 'kn_2',
        title: 'Quy tắc Quản trị Dữ liệu Học vụ K42 tại HUB',
        tag: 'Governance',
        sourceType: 'Official Source',
        linkedType: 'Document',
        linkedId: 'doc_ctdt_k42',
        updatedAt: isoDate,
        content: '1. Không dùng quy định K41 để tự động kết luận cho K42.\n2. Tín chỉ đã đăng ký (44 TC) khác với tín chỉ đã tích lũy.\n3. Lịch thi dự kiến không được tự động chuyển thành lịch thi chính thức khi chưa có thông báo xác nhận.'
      }
    ],
    auditLogs: [
      {
        id: 'aud_1',
        timestamp: new Date().toISOString(),
        actor: 'System Governance Engine',
        action: 'INITIAL_DATA_IMPORT',
        summary: 'Khởi tạo hồ sơ HUB MIS K42 (Lớp DH42HT02), nhập 44 tín chỉ trạng thái REGISTERED và gắn cờ NEEDS_VERIFICATION cho các tài liệu cần đối chiếu.',
        canUndo: false,
        snapshot: null
      }
    ],
    archive: [],
    notifications: [
      {
        id: 'noti_1',
        title: 'Phát hiện 4 điểm cần xác minh trong CTĐT & Thang điểm K42',
        message: 'Trùng mã ITS754, lặp STT 27c, nhóm tự chọn 27 TC và thang điểm 13 bậc đang ở trạng thái NEEDS_VERIFICATION.',
        time: 'Hôm nay',
        read: false,
        type: 'warning'
      },
      {
        id: 'noti_2',
        title: 'Hạn nộp Proposal GEN.IMPACT sắp đến (còn 5 ngày)',
        message: 'Ưu tiên hoàn thành cấu trúc dữ liệu và giải pháp MVP trước hạn chót.',
        time: 'Hôm nay',
        read: false,
        type: 'info'
      }
    ]
  };
}

// Navigation configuration
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Command' },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon, group: 'Command' },
  { id: 'tasks', label: 'My Tasks', icon: CheckSquare, group: 'Command' },
  { id: 'academic', label: 'Academic Planner', icon: GraduationCap, group: 'HUB Intelligence' },
  { id: 'opportunities', label: 'Events & Opportunities', icon: Compass, group: 'Growth' },
  { id: 'projects', label: 'Projects', icon: FolderKanban, group: 'Growth' },
  { id: 'journal', label: 'Journal', icon: BookOpen, group: 'Reflection' },
  { id: 'goals', label: 'Goals & Habits', icon: Target, group: 'Reflection' },
  { id: 'ai-planner', label: 'AI Planner', icon: Sparkles, group: 'Intelligence' },
  { id: 'knowledge', label: 'Knowledge Base', icon: Brain, group: 'Intelligence' },
  { id: 'documents', label: 'Document Library', icon: FileText, group: 'Governance' },
  { id: 'archive', label: 'Archive & Audit', icon: Archive, group: 'Governance' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'System' }
];

// Verification Badge Component
function VerificationBadge({ status }) {
  const map = {
    VERIFIED: {
      label: 'VERIFIED',
      cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      Icon: ShieldCheck
    },
    CONFIRMED: {
      label: 'CONFIRMED',
      cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      Icon: CheckCircle2
    },
    REGISTERED: {
      label: 'REGISTERED',
      cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
      Icon: FileCheck2
    },
    COMPLETED: {
      label: 'COMPLETED',
      cls: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
      Icon: Award
    },
    NEEDS_VERIFICATION: {
      label: 'NEEDS_VERIFICATION',
      cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
      Icon: AlertTriangle
    },
    NEEDS_REVIEW: {
      label: 'NEEDS_REVIEW',
      cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
      Icon: AlertCircle
    },
    CONFLICT: {
      label: 'CONFLICT',
      cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30',
      Icon: FileWarning
    },
    PRELIMINARY: {
      label: 'PRELIMINARY',
      cls: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30',
      Icon: Clock
    }
  };
  const item = map[status] || {
    label: status || 'UNVERIFIED',
    cls: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border-zinc-500/30',
    Icon: Info
  };
  const IconComp = item.Icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${item.cls}`}>
      <IconComp className="w-3 h-3 shrink-0" />
      <span>{item.label}</span>
    </span>
  );
}

/**
 * ============================================================================
 * MAIN APPLICATION COMPONENT: EUNOIA OS
 * ============================================================================
 */
export default function App() {
  // Persistent State Initialization
  const [db, setDb] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.profile && parsed.courses) {
          return parsed;
        }
      }
    } catch (e) {
      // Fallback to initial seed
    }
    return createInitialState();
  });

  // Save to localStorage whenever db changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...db,
        meta: { ...db.meta, lastUpdated: new Date().toISOString() }
      }));
    } catch (e) {
      // Ignore storage quota errors
    }
  }, [db]);

  // Sync dark mode class
  const isDark = db.preferences.theme === 'dark';
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Live Asia/Ho_Chi_Minh Clock
  const [hcmClock, setHcmClock] = useState(() => getHCMNow());
  useEffect(() => {
    const timer = setInterval(() => setHcmClock(getHCMNow()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Active Navigation & UI Modals
  const [activeNav, setActiveNav] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Keyboard shortcut Cmd/Ctrl + K for Global Search
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Audit logger helper with Undo snapshot support
  const recordAudit = useCallback((action, summary, snapshot = null) => {
    setDb((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: 'aud_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          timestamp: new Date().toISOString(),
          actor: 'User / Eunoia Governance',
          action,
          summary,
          canUndo: Boolean(snapshot),
          snapshot
        },
        ...prev.auditLogs.slice(0, 49)
      ]
    }));
  }, []);

  const handleUndoAudit = useCallback((auditId) => {
    setDb((prev) => {
      const target = prev.auditLogs.find((a) => a.id === auditId);
      if (!target || !target.snapshot) return prev;
      return {
        ...target.snapshot,
        auditLogs: [
          {
            id: 'aud_undo_' + Date.now(),
            timestamp: new Date().toISOString(),
            actor: 'User Undo Action',
            action: 'UNDO_' + target.action,
            summary: `Hoàn tác hành động: ${target.summary}`,
            canUndo: false,
            snapshot: null
          },
          ...prev.auditLogs.map((a) => (a.id === auditId ? { ...a, canUndo: false } : a))
        ]
      };
    });
    showToast('Đã hoàn tác thay đổi về trạng thái trước đó.', 'success');
  }, [showToast]);

  // Computed Academic Metrics (Strict governance: never count REGISTERED as COMPLETED)
  const academicStats = useMemo(() => {
    const courses = db.courses;
    const registeredHK1 = courses.filter((c) => c.semester === 'HK01/2026-2027' && c.status === 'REGISTERED');
    const registeredHK2 = courses.filter((c) => c.semester === 'HK02/2026-2027' && c.status === 'REGISTERED');
    const totalRegisteredCredits = courses
      .filter((c) => c.status === 'REGISTERED' || c.status === 'IN_PROGRESS')
      .reduce((sum, c) => sum + c.credits, 0);

    const completedCourses = courses.filter((c) => c.status === 'COMPLETED');
    const completedCredits = completedCourses.reduce((sum, c) => sum + c.credits, 0);

    // Graded courses calculation
    let gradedCredits = 0;
    let weightedPoints4 = 0;
    let weightedScore10 = 0;

    courses.forEach((c) => {
      const { attendance, group, midterm, final } = c.scores || {};
      if (attendance !== null && group !== null && midterm !== null && final !== null) {
        const w = c.weights || { attendance: 10, group: 20, midterm: 20, final: 50 };
        const final10 =
          (attendance * w.attendance + group * w.group + midterm * w.midterm + final * w.final) / 100;
        const mapped = mapScoreToGrade(final10, db.gradeScale);
        if (mapped.point4 !== null) {
          gradedCredits += c.credits;
          weightedPoints4 += mapped.point4 * c.credits;
          weightedScore10 += final10 * c.credits;
        }
      }
    });

    const gpa4 = gradedCredits > 0 ? (weightedPoints4 / gradedCredits).toFixed(2) : null;
    const avg10 = gradedCredits > 0 ? (weightedScore10 / gradedCredits).toFixed(2) : null;

    // Conduct Score summary
    let confirmedConduct = 0;
    let pendingConduct = 0;
    db.conductSections.forEach((sec) => {
      sec.criteria.forEach((cr) => {
        confirmedConduct += cr.confirmedPoints || 0;
        pendingConduct += cr.pendingPoints || 0;
      });
    });

    return {
      hk1Count: registeredHK1.length,
      hk1Credits: registeredHK1.reduce((s, c) => s + c.credits, 0),
      hk2Count: registeredHK2.length,
      hk2Credits: registeredHK2.reduce((s, c) => s + c.credits, 0),
      totalRegisteredCredits,
      completedCredits,
      gradedCredits,
      gpa4,
      avg10,
      targetTotalCredits: 123,
      confirmedConduct,
      pendingConduct,
      estimatedConduct: Math.min(100, confirmedConduct + pendingConduct)
    };
  }, [db.courses, db.gradeScale, db.conductSections]);

  // Global Search Results
  const globalSearchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    db.courses.forEach((c) => {
      if (c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)) {
        results.push({
          type: 'Học phần HUB',
          title: `${c.code} — ${c.name}`,
          meta: `${c.credits} TC · ${c.semester} · ${c.status}`,
          nav: 'academic'
        });
      }
    });
    db.tasks.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q)) {
        results.push({
          type: 'Task',
          title: t.title,
          meta: `Hạn: ${t.deadline} · ${t.status}`,
          nav: 'tasks'
        });
      }
    });
    db.events.forEach((e) => {
      if (e.title.toLowerCase().includes(q) || (e.location || '').toLowerCase().includes(q)) {
        results.push({
          type: 'Sự kiện / Lịch',
          title: e.title,
          meta: `${e.date} (${e.startTime}–${e.endTime}) · ${e.location}`,
          nav: 'calendar'
        });
      }
    });
    db.opportunities.forEach((o) => {
      if (o.title.toLowerCase().includes(q) || o.category.toLowerCase().includes(q)) {
        results.push({
          type: 'Cơ hội / Cuộc thi',
          title: o.title,
          meta: `Hạn: ${o.deadline} · ${o.tier}`,
          nav: 'opportunities'
        });
      }
    });
    db.documents.forEach((d) => {
      if (d.title.toLowerCase().includes(q) || d.summary.toLowerCase().includes(q)) {
        results.push({
          type: 'Tài liệu',
          title: d.title,
          meta: `${d.docType} · ${d.verificationStatus}`,
          nav: 'documents'
        });
      }
    });
    db.knowledgeNotes.forEach((k) => {
      if (k.title.toLowerCase().includes(q) || k.content.toLowerCase().includes(q)) {
        results.push({
          type: 'Knowledge Base',
          title: k.title,
          meta: `Tag: ${k.tag} · ${k.sourceType}`,
          nav: 'knowledge'
        });
      }
    });
    return results.slice(0, 12);
  }, [globalSearchQuery, db]);

  // Ordered Navigation Items
  const orderedNavItems = useMemo(() => {
    const order = db.preferences.navOrder || NAV_ITEMS.map((i) => i.id);
    const map = new Map(NAV_ITEMS.map((i) => [i.id, i]));
    const list = [];
    order.forEach((id) => {
      if (map.has(id)) {
        list.push(map.get(id));
        map.delete(id);
      }
    });
    map.forEach((val) => list.push(val));
    return list;
  }, [db.preferences.navOrder]);

  const togglePinNav = (id) => {
    setDb((prev) => {
      const pinned = prev.preferences.pinnedNav || [];
      const next = pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id];
      return { ...prev, preferences: { ...prev.preferences, pinnedNav: next } };
    });
  };

  const unreadNotiCount = db.notifications.filter((n) => !n.read).length;

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0C0D10] text-zinc-900 dark:text-zinc-100 flex flex-col lg:flex-row font-sans antialiased selection:bg-indigo-500/20">
        {/* Mobile Overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* SIDEBAR NAVIGATION */}
        <aside
          className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-white dark:bg-[#12141A] border-r border-zinc-200/80 dark:border-zinc-800/80 flex flex-col transition-all duration-200 ${
            db.preferences.sidebarCollapsed ? 'lg:w-20' : 'lg:w-68'
          } ${mobileMenuOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'}`}
        >
          {/* Brand Header */}
          <div className="h-16 px-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between shrink-0">
            <button
              onClick={() => setActiveNav('dashboard')}
              className="flex items-center gap-2.5 text-left overflow-hidden"
            >
              <div className="w-9 h-9 rounded-xl bg-zinc-900 dark:bg-indigo-600 text-white flex items-center justify-center font-semibold tracking-tight shadow-xs shrink-0">
                E
              </div>
              {!db.preferences.sidebarCollapsed && (
                <div className="truncate">
                  <div className="font-semibold text-sm tracking-tight flex items-center gap-1.5">
                    <span>EUNOIA OS</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium">
                      HUB K42
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Personal & Academic OS
                  </div>
                </div>
              )}
            </button>
            <button
              onClick={() =>
                setDb((prev) => ({
                  ...prev,
                  preferences: {
                    ...prev.preferences,
                    sidebarCollapsed: !prev.preferences.sidebarCollapsed
                  }
                }))
              }
              className="hidden lg:flex p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              title="Thu gọn / Mở rộng thanh điều hướng"
            >
              {db.preferences.sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Pinned Modules Quick Section */}
          {!db.preferences.sidebarCollapsed && db.preferences.pinnedNav?.length > 0 && (
            <div className="px-3 pt-3 pb-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                <span>Đã ghim</span>
                <Pin className="w-3 h-3" />
              </div>
              <div className="space-y-0.5">
                {db.preferences.pinnedNav.map((pinId) => {
                  const item = NAV_ITEMS.find((n) => n.id === pinId);
                  if (!item) return null;
                  const Icon = item.icon;
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={'pin_' + item.id}
                      onClick={() => {
                        setActiveNav(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-indigo-600 dark:text-white'
                          : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* All 13 Modules Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
            {!db.preferences.sidebarCollapsed && (
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Hệ điều hành (13 Modules)
              </div>
            )}
            {orderedNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              const isPinned = db.preferences.pinnedNav?.includes(item.id);
              return (
                <div key={item.id} className="group relative flex items-center">
                  <button
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    title={item.label}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 shadow-2xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-indigo-600 dark:text-indigo-400' : ''
                      }`}
                    />
                    {!db.preferences.sidebarCollapsed && (
                      <span className="truncate flex-1 text-left">{item.label}</span>
                    )}
                    {!db.preferences.sidebarCollapsed && item.id === 'academic' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        4 cảnh báo
                      </span>
                    )}
                  </button>
                  {!db.preferences.sidebarCollapsed && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinNav(item.id);
                      }}
                      title={isPinned ? 'Bỏ ghim' : 'Ghim module'}
                      className="opacity-0 group-hover:opacity-100 absolute right-2 p-1 rounded hover:bg-zinc-200/70 dark:hover:bg-zinc-700 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-opacity"
                    >
                      {isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                    </button>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Student Profile Footer */}
          <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800">
              <div className="w-8 h-8 rounded-lg bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-semibold text-xs shrink-0">
                K42
              </div>
              {!db.preferences.sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{db.profile.className} · MIS</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    ĐH Ngân hàng TP.HCM
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* TOP COMMAND BAR */}
          <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#12141A]/85 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80 px-4 lg:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Global Search Trigger */}
              <button
                onClick={() => setGlobalSearchOpen(true)}
                className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs sm:text-sm w-48 sm:w-72 md:w-80 transition-colors"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1 text-left">Tìm học phần, task, lịch, cơ hội...</span>
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              {/* Timezone & Sync Indicator */}
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>UTC+7 · {hcmClock.isoDate}</span>
              </div>

              {/* AI Assistant Toggle */}
              <button
                onClick={() => setAssistantOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  assistantOpen
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
                title="Eunoia Source-Aware AI Assistant"
              >
                <Sparkles className="w-4 h-4 text-indigo-500 dark:text-indigo-400" style={assistantOpen ? { color: '#fff' } : {}} />
                <span className="hidden sm:inline">AI Assistant</span>
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  className="relative p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  title="Trung tâm thông báo"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotiCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadNotiCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#161820] border border-zinc-200 dark:border-zinc-800 shadow-xl p-4 z-50">
                    <div className="flex items-center justify-between pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
                      <span className="font-semibold text-sm">Thông báo & Cảnh báo Quản trị</span>
                      <button
                        onClick={() =>
                          setDb((prev) => ({
                            ...prev,
                            notifications: prev.notifications.map((n) => ({ ...n, read: true }))
                          }))
                        }
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Đánh dấu đã đọc
                      </button>
                    </div>
                    <div className="mt-2.5 space-y-2 max-h-72 overflow-y-auto">
                      {db.notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 rounded-xl border text-xs ${
                            n.read
                              ? 'bg-zinc-50/60 dark:bg-zinc-900/40 border-zinc-200/60 dark:border-zinc-800'
                              : 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200/70 dark:border-indigo-800/50'
                          }`}
                        >
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">{n.title}</div>
                          <div className="text-zinc-600 dark:text-zinc-400 mt-1">{n.message}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <button
                onClick={() =>
                  setDb((prev) => ({
                    ...prev,
                    preferences: {
                      ...prev.preferences,
                      theme: prev.preferences.theme === 'dark' ? 'light' : 'dark'
                    }
                  }))
                }
                className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                title="Chuyển giao diện Sáng / Tối"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Top Capture Anything Button */}
              <button
                onClick={() => setCaptureOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-indigo-600 hover:bg-zinc-800 dark:hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Capture Anything</span>
              </button>
            </div>
          </header>

          {/* DYNAMIC MODULE WORKSPACE */}
          <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto pb-24">
            {activeNav === 'dashboard' && (
              <DashboardModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                academicStats={academicStats}
                setActiveNav={setActiveNav}
                setCaptureOpen={setCaptureOpen}
                showToast={showToast}
              />
            )}
            {activeNav === 'calendar' && (
              <CalendarModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                recordAudit={recordAudit}
                showToast={showToast}
              />
            )}
            {activeNav === 'tasks' && (
              <TasksModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                recordAudit={recordAudit}
                showToast={showToast}
              />
            )}
            {activeNav === 'academic' && (
              <AcademicPlannerModule
                db={db}
                setDb={setDb}
                academicStats={academicStats}
                recordAudit={recordAudit}
                showToast={showToast}
              />
            )}
            {activeNav === 'opportunities' && (
              <OpportunitiesModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                recordAudit={recordAudit}
                showToast={showToast}
              />
            )}
            {activeNav === 'projects' && (
              <ProjectsModule
                db={db}
                setDb={setDb}
                showToast={showToast}
              />
            )}
            {activeNav === 'journal' && (
              <JournalModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                showToast={showToast}
              />
            )}
            {activeNav === 'goals' && (
              <GoalsHabitsModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                showToast={showToast}
              />
            )}
            {activeNav === 'ai-planner' && (
              <AIPlannerModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                recordAudit={recordAudit}
                handleUndoAudit={handleUndoAudit}
                showToast={showToast}
              />
            )}
            {activeNav === 'knowledge' && (
              <KnowledgeBaseModule
                db={db}
                setDb={setDb}
                hcmClock={hcmClock}
                showToast={showToast}
              />
            )}
            {activeNav === 'documents' && (
              <DocumentLibraryModule
                db={db}
                setDb={setDb}
                setCaptureOpen={setCaptureOpen}
                showToast={showToast}
              />
            )}
            {activeNav === 'archive' && (
              <ArchiveAuditModule
                db={db}
                setDb={setDb}
                handleUndoAudit={handleUndoAudit}
                showToast={showToast}
              />
            )}
            {activeNav === 'settings' && (
              <SettingsModule
                db={db}
                setDb={setDb}
                showToast={showToast}
              />
            )}
          </main>
        </div>

        {/* FLOATING SYSTEM BUTTON: CAPTURE ANYTHING */}
        <button
          onClick={() => setCaptureOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-3 rounded-2xl bg-zinc-900 dark:bg-indigo-600 text-white font-semibold text-xs sm:text-sm shadow-lg hover:scale-[1.02] active:scale-[0.99] transition-all border border-white/10"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>CAPTURE ANYTHING</span>
        </button>

        {/* GLOBAL AI CAPTURE CENTER MODAL */}
        {captureOpen && (
          <AICaptureModal
            db={db}
            setDb={setDb}
            hcmClock={hcmClock}
            onClose={() => setCaptureOpen(false)}
            recordAudit={recordAudit}
            showToast={showToast}
          />
        )}

        {/* GLOBAL SOURCE-AWARE AI ASSISTANT DRAWER */}
        {assistantOpen && (
          <GlobalAIAssistantDrawer
            db={db}
            setDb={setDb}
            academicStats={academicStats}
            hcmClock={hcmClock}
            onClose={() => setAssistantOpen(false)}
            showToast={showToast}
          />
        )}

        {/* GLOBAL SEARCH MODAL (Cmd/Ctrl + K) */}
        {globalSearchOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 p-4"
            onClick={() => setGlobalSearchOpen(false)}
          >
            <div
              className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#151821] border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
                <Search className="w-5 h-5 text-zinc-400" />
                <input
                  autoFocus
                  type="text"
                  value={globalSearchQuery}
                  onChange={(e) => setGlobalSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm học phần (ITS304, MAE702...), task, lịch, tài liệu, cơ hội..."
                  className="flex-1 bg-transparent outline-none text-sm"
                />
                <button
                  onClick={() => setGlobalSearchOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto p-2">
                {globalSearchQuery.trim() === '' ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    Nhập từ khóa để truy xuất toàn bộ cơ sở dữ liệu cá nhân & học vụ HUB K42.
                  </div>
                ) : globalSearchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    Không tìm thấy bản ghi khớp với "{globalSearchQuery}".
                  </div>
                ) : (
                  <div className="space-y-1">
                    {globalSearchResults.map((res, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setActiveNav(res.nav);
                          setGlobalSearchOpen(false);
                        }}
                        className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold">{res.title}</div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">{res.meta}</div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 font-medium">
                          {res.type}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* NON-BLOCKING TOAST NOTIFICATION */}
        {toast && (
          <div className="fixed bottom-20 right-5 z-50 max-w-sm rounded-xl bg-zinc-900 dark:bg-zinc-800 text-white px-4 py-3 shadow-xl border border-zinc-700/70 flex items-center gap-2.5 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 1: DASHBOARD — PERSONAL COMMAND CENTER
 * ============================================================================
 */
function DashboardModule({ db, setDb, hcmClock, academicStats, setActiveNav, setCaptureOpen, showToast }) {
  const [customizeWidgets, setCustomizeWidgets] = useState(false);

  const todayEvents = useMemo(
    () =>
      db.events
        .filter((e) => e.date === hcmClock.isoDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [db.events, hcmClock.isoDate]
  );

  // AI Daily Focus: Top 3 prioritized tasks with concrete reasoning
  const dailyFocusTasks = useMemo(() => {
    const active = db.tasks.filter((t) => t.status !== 'Done' && t.status !== 'Archived');
    const priorityScore = { Urgent: 40, High: 25, Medium: 15, Low: 5 };
    return [...active]
      .sort((a, b) => {
        const scoreA = (priorityScore[a.priority] || 10) - (new Date(a.deadline) - new Date(hcmClock.isoDate)) / 86400000;
        const scoreB = (priorityScore[b.priority] || 10) - (new Date(b.deadline) - new Date(hcmClock.isoDate)) / 86400000;
        return scoreB - scoreA;
      })
      .slice(0, 3)
      .map((t) => {
        let reason = `Hạn chót ${t.deadline} · Mức ưu tiên ${t.priority}.`;
        if (t.projectId === 'proj_genimpact') {
          reason = 'Liên kết trực tiếp cuộc thi GEN.IMPACT (đóng đơn trong 5 ngày) và định hướng Product + Social Impact.';
        } else if (t.courseCode) {
          reason = `Học phần ${t.courseCode} đang học kỳ HK02/2026–2027, hoàn thành sớm giúp giảm tải tuần ôn thi.`;
        } else if (t.category === 'Academic Governance') {
          reason = 'Cần xác minh quy chế K42 để mở khóa điều kiện xét tốt nghiệp chính xác.';
        }
        return { ...t, aiReason: reason };
      });
  }, [db.tasks, hcmClock.isoDate]);

  const upcomingDeadlines = useMemo(() => {
    return db.tasks
      .filter((t) => t.status !== 'Done' && t.status !== 'Archived')
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 5);
  }, [db.tasks]);

  // Free time calculation for today (between 07:30 and 22:00 = 870 mins)
  const freeMinutesToday = useMemo(() => {
    let busy = 0;
    todayEvents.forEach((e) => {
      const [sh, sm] = e.startTime.split(':').map(Number);
      const [eh, em] = e.endTime.split(':').map(Number);
      busy += Math.max(0, eh * 60 + em - (sh * 60 + sm));
    });
    return Math.max(0, 870 - busy);
  }, [todayEvents]);

  const toggleWidget = (wId) => {
    setDb((prev) => {
      const list = prev.preferences.visibleWidgets || [];
      const next = list.includes(wId) ? list.filter((x) => x !== wId) : [...list, wId];
      return { ...prev, preferences: { ...prev.preferences, visibleWidgets: next } };
    });
  };

  const completeTask = (taskId) => {
    setDb((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status: 'Done' } : t))
    }));
    showToast('Đã đánh dấu hoàn thành công việc.', 'success');
  };

  const widgetDefs = [
    { id: 'daily_focus', label: 'Daily Focus (Top 3 AI đề xuất)' },
    { id: 'today_schedule', label: 'Timeline Hôm Nay' },
    { id: 'academic_snapshot', label: 'Tiến độ Học vụ HUB K42' },
    { id: 'upcoming_deadlines', label: 'Deadline Sắp Tới' },
    { id: 'conduct_snapshot', label: 'Điểm Rèn Luyện 2026–2027' },
    { id: 'opportunity_alerts', label: 'Cơ hội & Cuộc thi Phù hợp' },
    { id: 'project_progress', label: 'Tiến độ Dự án' },
    { id: 'workload_forecast', label: 'Dự báo Khối lượng & Thời gian rảnh' }
  ];

  const isVisible = (id) => (db.preferences.visibleWidgets || []).includes(id);

  return (
    <div className="space-y-6">
      {/* Command Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 shadow-2xs">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="font-medium text-indigo-600 dark:text-indigo-400">
              {hcmClock.formattedFull} (Asia/Ho_Chi_Minh)
            </span>
            <span>·</span>
            <span>Lớp {db.profile.className} — Khóa {db.profile.cohort}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mt-1">
            Personal Command Center — Eunoia OS
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Hôm nay bạn có <strong className="text-zinc-800 dark:text-zinc-200">{todayEvents.length} lịch trình</strong>,{' '}
            <strong className="text-zinc-800 dark:text-zinc-200">{dailyFocusTasks.length} việc trọng tâm</strong> và khoảng{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {(freeMinutesToday / 60).toFixed(1)} giờ rảnh
            </strong>{' '}
            trong khung làm việc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCustomizeWidgets((p) => !p)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Tùy chỉnh Widgets</span>
          </button>
          <button
            onClick={() => setCaptureOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Nhập TKB / Tài liệu / Note</span>
          </button>
        </div>
      </div>

      {/* Widget Customizer Bar */}
      {customizeWidgets && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-indigo-200 dark:border-indigo-900/60">
          <div className="text-xs font-semibold mb-2.5">Ẩn / Hiện các Widgets trên Dashboard:</div>
          <div className="flex flex-wrap gap-2">
            {widgetDefs.map((w) => {
              const active = isVisible(w.id);
              return (
                <button
                  key={w.id}
                  onClick={() => toggleWidget(w.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => setActiveNav('academic')}
          className="cursor-pointer p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-400/60 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Tín chỉ ĐKHP (2026–2027)</span>
            <GraduationCap className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{academicStats.totalRegisteredCredits} TC</div>
          <div className="text-[11px] text-sky-600 dark:text-sky-400 mt-1">
            HK01: 16 TC · HK02: 28 TC (REGISTERED)
          </div>
        </div>

        <div
          onClick={() => setActiveNav('academic')}
          className="cursor-pointer p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-400/60 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>GPA Tích Lũy (Hệ 4)</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold mt-1.5">
            {academicStats.gpa4 ? academicStats.gpa4 : 'Chưa có điểm'}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            {academicStats.gradedCredits > 0
              ? `Tính trên ${academicStats.gradedCredits} TC đã có điểm`
              : 'Nhập điểm thành phần để tính ngay'}
          </div>
        </div>

        <div
          onClick={() => setActiveNav('academic')}
          className="cursor-pointer p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-400/60 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Điểm Rèn Luyện 26–27</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{academicStats.confirmedConduct} / 100</div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
            Chờ duyệt: +{academicStats.pendingConduct}đ · Dự kiến: {academicStats.estimatedConduct}đ
          </div>
        </div>

        <div
          onClick={() => setActiveNav('ai-planner')}
          className="cursor-pointer p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-400/60 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Thời gian rảnh hôm nay</span>
            <Clock className="w-4 h-4 text-teal-500" />
          </div>
          <div className="text-2xl font-bold mt-1.5">{(freeMinutesToday / 60).toFixed(1)} giờ</div>
          <div className="text-[11px] text-zinc-500 mt-1">
            {upcomingDeadlines.length} deadline đang theo dõi
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Columns */}
        <div className="lg:col-span-7 space-y-5">
          {/* DAILY FOCUS WIDGET */}
          {isVisible('daily_focus') && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-semibold text-sm">Daily Focus — 3 Việc Quan Trọng Nhất Hôm Nay</h2>
                </div>
                <button
                  onClick={() => setActiveNav('tasks')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Tất cả tasks →
                </button>
              </div>
              <div className="space-y-3">
                {dailyFocusTasks.map((task, index) => (
                  <div
                    key={task.id}
                    className="p-3.5 rounded-xl bg-zinc-50/90 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">
                          {index + 1}
                        </span>
                        <span className="font-semibold text-xs sm:text-sm">{task.title}</span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 pl-7">
                        <strong>Lý do ưu tiên:</strong> {task.aiReason}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pl-7 pt-1 text-[11px] text-zinc-500">
                        <span>Hạn: {task.deadline}</span>
                        <span>·</span>
                        <span>Thời lượng: ~{task.estimatedMinutes} phút</span>
                        <span>·</span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                          Bước tiếp: {task.subtasks?.find((s) => !s.done)?.text || 'Thực thi tập trung 1 block'}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => completeTask(task.id)}
                      title="Đánh dấu hoàn thành"
                      className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-colors shrink-0"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TODAY'S TIMELINE WIDGET */}
          {isVisible('today_schedule') && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-semibold text-sm">Today's Timeline ({hcmClock.isoDate})</h2>
                </div>
                <button
                  onClick={() => setActiveNav('calendar')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Mở Calendar →
                </button>
              </div>
              {todayEvents.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl">
                  Không có sự kiện cố định hôm nay. Bạn có thể dùng AI Planner để phân bổ task.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {todayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center gap-3 p-3 rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50"
                    >
                      <div className="w-24 shrink-0 text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {ev.startTime} – {ev.endTime}
                      </div>
                      <div className="w-1 self-stretch rounded-full bg-indigo-500" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold truncate">{ev.title}</div>
                        <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-2 mt-0.5">
                          <span>{ev.location}</span>
                          <span>·</span>
                          <span>Nguồn: {ev.source}</span>
                        </div>
                      </div>
                      <VerificationBadge status={ev.verificationStatus} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROJECT PROGRESS WIDGET */}
          {isVisible('project_progress') && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-semibold text-sm">Dự án Đang Triển Khai</h2>
                </div>
                <button
                  onClick={() => setActiveNav('projects')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Workspace dự án →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {db.projects.map((p) => {
                  const doneMs = p.milestones.filter((m) => m.completed).length;
                  const pct = p.milestones.length ? Math.round((doneMs / p.milestones.length) * 100) : 0;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setActiveNav('projects')}
                      className="cursor-pointer p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 hover:border-indigo-400/50"
                    >
                      <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                        {p.category}
                      </div>
                      <div className="font-semibold text-xs mt-1 line-clamp-1">{p.title}</div>
                      <div className="mt-3">
                        <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
                          <span>Milestones</span>
                          <span>
                            {doneMs}/{p.milestones.length} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right 5 Columns */}
        <div className="lg:col-span-5 space-y-5">
          {/* ACADEMIC GOVERNANCE & PROGRESS WIDGET */}
          {isVisible('academic_snapshot') && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-semibold text-sm">HUB Academic Intelligence (K42)</h2>
                </div>
                <VerificationBadge status="NEEDS_VERIFICATION" />
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800">
                  <div className="flex justify-between mb-1">
                    <span className="text-zinc-500">Tổng tín chỉ CTĐT (HTTT & CĐS)</span>
                    <span className="font-semibold">
                      {academicStats.completedCredits} tích lũy / {academicStats.totalRegisteredCredits} ĐKHP / 123 TC
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex">
                    <div
                      className="bg-emerald-500 h-full"
                      style={{ width: `${(academicStats.completedCredits / 123) * 100}%` }}
                      title="Đã tích lũy"
                    />
                    <div
                      className="bg-sky-500 h-full"
                      style={{ width: `${(academicStats.totalRegisteredCredits / 123) * 100}%` }}
                      title="Đã đăng ký (REGISTERED)"
                    />
                  </div>
                  <div className="flex gap-4 mt-1.5 text-[11px] text-zinc-500">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" /> Đã tích lũy ({academicStats.completedCredits})
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-sky-500" /> Đã đăng ký ({academicStats.totalRegisteredCredits})
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{db.validationIssues.filter((v) => !v.resolved).length} điểm dữ liệu cần đối chiếu K42</span>
                  </div>
                  <p className="text-[11px] mt-1 opacity-90">
                    Trùng mã ITS754, lặp STT 27c, nhóm tự chọn 27 TC và thang quy đổi điểm 13 bậc chưa được khóa làm căn cứ tốt nghiệp.
                  </p>
                  <button
                    onClick={() => setActiveNav('academic')}
                    className="mt-2 text-[11px] font-semibold underline"
                  >
                    Mở HUB Academic Planner để kiểm tra →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* OPPORTUNITY ALERTS WIDGET */}
          {isVisible('opportunity_alerts') && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-semibold text-sm">Opportunity Alerts (AI Ranked)</h2>
                </div>
                <button
                  onClick={() => setActiveNav('opportunities')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Khám phá thêm →
                </button>
              </div>
              <div className="space-y-2.5">
                {db.opportunities.slice(0, 3).map((opp) => (
                  <div
                    key={opp.id}
                    onClick={() => setActiveNav('opportunities')}
                    className="cursor-pointer p-3 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 hover:border-indigo-400/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold">
                        {opp.tier} · Fit {opp.fitScore}%
                      </span>
                      <span className="text-[11px] text-zinc-500">Hạn: {opp.deadline}</span>
                    </div>
                    <div className="text-xs font-semibold mt-1.5">{opp.title}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5 line-clamp-1">{opp.aiReason}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* UPCOMING DEADLINES WIDGET */}
          {isVisible('upcoming_deadlines') && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-rose-500" />
                  <h2 className="font-semibold text-sm">Deadline & Lịch Thi Dự Kiến</h2>
                </div>
              </div>
              <div className="space-y-2">
                {upcomingDeadlines.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-[11px] text-zinc-500">{t.category}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-mono text-[11px] shrink-0">
                      {t.deadline}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 2: CALENDAR — TIME MANAGEMENT ENGINE (5 VIEWS + CONFLICT DETECTION)
 * ============================================================================
 */
function CalendarModule({ db, setDb, hcmClock, recordAudit, showToast }) {
  const [view, setView] = useState('Week'); // Day | Week | Month | Agenda | Timeline
  const [selectedDate, setSelectedDate] = useState(hcmClock.isoDate);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showGCalModal, setShowGCalModal] = useState(false);

  const categories = [
    'University',
    'Exam',
    'Assignment',
    'Competition',
    'Career',
    'Work',
    'Meeting',
    'Personal',
    'Health',
    'Social',
    'Project',
    'Focus Time',
    'Rest'
  ];

  const [form, setForm] = useState({
    title: '',
    description: '',
    date: hcmClock.isoDate,
    startTime: '09:00',
    endTime: '11:00',
    location: '',
    category: 'Personal',
    priority: 'Medium',
    recurrence: 'Không lặp',
    courseCode: '',
    isFixed: false
  });

  // Detect scheduling conflicts across all events on the same date
  const conflicts = useMemo(() => {
    const found = [];
    const byDate = {};
    db.events.forEach((ev) => {
      if (!byDate[ev.date]) byDate[ev.date] = [];
      byDate[ev.date].push(ev);
    });
    Object.entries(byDate).forEach(([date, list]) => {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.startTime < b.endTime && b.startTime < a.endTime) {
            found.push({ date, a, b });
          }
        }
      }
    });
    return found;
  }, [db.events]);

  const filteredEvents = useMemo(() => {
    return db.events
      .filter((e) => categoryFilter === 'ALL' || e.category === categoryFilter)
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [db.events, categoryFilter]);

  // Generate 7 days around selectedDate for Week view
  const weekDays = useMemo(() => {
    const dt = new Date(selectedDate + 'T00:00:00Z');
    const day = dt.getUTCDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const monday = new Date(dt);
    monday.setUTCDate(dt.getUTCDate() + diffToMon);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setUTCDate(monday.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, [selectedDate]);

  // Generate Month calendar grid
  const monthGrid = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    const firstDay = new Date(Date.UTC(y, m - 1, 1));
    const startOffset = (firstDay.getUTCDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [selectedDate]);

  const openCreateModal = (presetDate = selectedDate) => {
    setEditingEvent(null);
    setForm({
      title: '',
      description: '',
      date: presetDate,
      startTime: '09:00',
      endTime: '11:00',
      location: '',
      category: 'Personal',
      priority: 'Medium',
      recurrence: 'Không lặp',
      courseCode: '',
      isFixed: false
    });
    setShowEventModal(true);
  };

  const openEditModal = (ev) => {
    setEditingEvent(ev);
    setForm({
      title: ev.title,
      description: ev.description || '',
      date: ev.date,
      startTime: ev.startTime,
      endTime: ev.endTime,
      location: ev.location || '',
      category: ev.category,
      priority: ev.priority || 'Medium',
      recurrence: ev.recurrence || 'Không lặp',
      courseCode: ev.courseCode || '',
      isFixed: Boolean(ev.isFixed)
    });
    setShowEventModal(true);
  };

  const saveEvent = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (form.startTime >= form.endTime) {
      showToast('Giờ kết thúc phải sau giờ bắt đầu.', 'warning');
      return;
    }

    const snapshot = JSON.parse(JSON.stringify(db));
    if (editingEvent) {
      setDb((prev) => ({
        ...prev,
        events: prev.events.map((item) =>
          item.id === editingEvent.id
            ? {
                ...item,
                ...form,
                verificationStatus: 'CONFIRMED'
              }
            : item
        )
      }));
      recordAudit('UPDATE_EVENT', `Cập nhật sự kiện: ${form.title}`, snapshot);
      showToast('Đã cập nhật sự kiện.', 'success');
    } else {
      const newEv = {
        id: 'evt_' + Date.now(),
        ...form,
        status: 'CONFIRMED',
        projectId: null,
        source: 'Tạo thủ công bởi người dùng',
        verificationStatus: 'CONFIRMED'
      };
      setDb((prev) => ({ ...prev, events: [...prev.events, newEv] }));
      recordAudit('CREATE_EVENT', `Thêm sự kiện mới: ${form.title} (${form.date})`, snapshot);
      showToast('Đã lưu sự kiện vào lịch.', 'success');
    }
    setShowEventModal(false);
  };

  const deleteEvent = (ev) => {
    const snapshot = JSON.parse(JSON.stringify(db));
    setDb((prev) => ({
      ...prev,
      events: prev.events.filter((item) => item.id !== ev.id)
    }));
    recordAudit('DELETE_EVENT', `Xóa sự kiện: ${ev.title}`, snapshot);
    showToast('Đã xóa sự kiện (có thể hoàn tác trong Archive & Audit).', 'info');
    setShowEventModal(false);
  };

  const convertEventToTask = (ev) => {
    const newTask = {
      id: 'tsk_from_ev_' + Date.now(),
      title: `Chuẩn bị: ${ev.title}`,
      description: ev.description || `Tạo từ sự kiện ngày ${ev.date}`,
      category: ev.category,
      priority: ev.priority || 'Medium',
      deadline: ev.date,
      estimatedMinutes: 60,
      status: 'Todo',
      courseCode: ev.courseCode || null,
      projectId: ev.projectId || null,
      scheduledSlot: null,
      subtasks: []
    };
    setDb((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
    showToast('Đã chuyển sự kiện thành Task chuẩn bị.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Calendar — Time Management Engine</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Quản lý lịch học HUB cố định, lịch thi, sự kiện dự án và phát hiện xung đột thời gian.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 5 Mandatory Views */}
          <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1 border border-zinc-200/70 dark:border-zinc-800">
            {['Day', 'Week', 'Month', 'Agenda', 'Timeline'].map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  view === v
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowGCalModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Google Calendar</span>
          </button>

          <button
            onClick={() => openCreateModal(selectedDate)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm sự kiện</span>
          </button>
        </div>
      </div>

      {/* Conflict Alert Banner */}
      {conflicts.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
          <div>
            <div className="font-semibold">Phát hiện {conflicts.length} xung đột khung giờ trên lịch!</div>
            {conflicts.map((c, idx) => (
              <div key={idx} className="mt-1">
                Ngày <strong>{c.date}</strong>: "{c.a.title}" ({c.a.startTime}–{c.a.endTime}) trùng giờ với "{c.b.title}" ({c.b.startTime}–{c.b.endTime}).
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Date Navigation & Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedDate(addDaysISO(selectedDate, -7))}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161D] text-xs"
          >
            ← Tuần trước
          </button>
          <button
            onClick={() => setSelectedDate(hcmClock.isoDate)}
            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161D] text-xs font-semibold"
          >
            Hôm nay ({hcmClock.isoDate})
          </button>
          <button
            onClick={() => setSelectedDate(addDaysISO(selectedDate, 7))}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161D] text-xs"
          >
            Tuần sau →
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161D] text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-zinc-400" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14161D] text-xs"
          >
            <option value="ALL">Tất cả danh mục ({db.events.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* VIEW: WEEK */}
      {view === 'Week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((dayStr) => {
            const dayEvents = filteredEvents.filter((e) => e.date === dayStr);
            const isToday = dayStr === hcmClock.isoDate;
            const dayName = new Date(dayStr + 'T00:00:00Z').toLocaleDateString('vi-VN', { weekday: 'short' });
            return (
              <div
                key={dayStr}
                className={`rounded-2xl p-3 border min-h-[260px] flex flex-col ${
                  isToday
                    ? 'bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-400/60'
                    : 'bg-white dark:bg-[#14161D] border-zinc-200/80 dark:border-zinc-800/80'
                }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-zinc-200/60 dark:border-zinc-800">
                  <div>
                    <div className="text-[11px] uppercase text-zinc-500">{dayName}</div>
                    <div className={`text-sm font-bold ${isToday ? 'text-indigo-600 dark:text-indigo-400' : ''}`}>
                      {dayStr.slice(5)}
                    </div>
                  </div>
                  <button
                    onClick={() => openCreateModal(dayStr)}
                    className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
                    title="Thêm vào ngày này"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 space-y-2 flex-1">
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => openEditModal(ev)}
                      className={`cursor-pointer p-2.5 rounded-xl border text-xs transition-all hover:shadow-xs ${
                        ev.category === 'Exam'
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : ev.isFixed
                          ? 'bg-indigo-500/10 border-indigo-500/30'
                          : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {ev.startTime}–{ev.endTime}
                      </div>
                      <div className="font-semibold mt-0.5 leading-snug">{ev.title}</div>
                      {ev.location && (
                        <div className="text-[10px] text-zinc-500 mt-1 truncate">{ev.location}</div>
                      )}
                      {ev.isFixed && (
                        <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" /> Cố định
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW: DAY */}
      {view === 'Day' && (
        <div className="bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5">
          <h2 className="font-semibold text-sm mb-4">Lịch trình chi tiết ngày {selectedDate}</h2>
          <div className="space-y-3">
            {filteredEvents.filter((e) => e.date === selectedDate).length === 0 ? (
              <div className="text-xs text-zinc-500 py-8 text-center">Không có sự kiện trong ngày này.</div>
            ) : (
              filteredEvents
                .filter((e) => e.date === selectedDate)
                .map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {ev.startTime} – {ev.endTime}
                        </span>
                        <VerificationBadge status={ev.verificationStatus} />
                      </div>
                      <div className="font-semibold text-sm mt-1">{ev.title}</div>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        {ev.location} · Nguồn: {ev.source}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => convertEventToTask(ev)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      >
                        + Tạo Task chuẩn bị
                      </button>
                      <button
                        onClick={() => openEditModal(ev)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white text-xs"
                      >
                        Sửa
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* VIEW: MONTH */}
      {view === 'Month' && (
        <div className="bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-4">
          <div className="text-sm font-semibold mb-3">Tháng {selectedDate.slice(0, 7)}</div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-zinc-500 pb-2">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthGrid.map((cellDate, idx) => {
              if (!cellDate) return <div key={'empty_' + idx} className="h-24 rounded-xl bg-zinc-50/40 dark:bg-zinc-900/20" />;
              const evs = filteredEvents.filter((e) => e.date === cellDate);
              return (
                <div
                  key={cellDate}
                  onClick={() => {
                    setSelectedDate(cellDate);
                    setView('Day');
                  }}
                  className={`cursor-pointer h-24 p-2 rounded-xl border text-left overflow-hidden hover:border-indigo-400 ${
                    cellDate === hcmClock.isoDate
                      ? 'border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20'
                      : 'border-zinc-200/70 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{Number(cellDate.slice(8))}</div>
                  <div className="mt-1 space-y-1">
                    {evs.slice(0, 2).map((e) => (
                      <div key={e.id} className="text-[10px] truncate px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                        {e.startTime} {e.title}
                      </div>
                    ))}
                    {evs.length > 2 && <div className="text-[10px] text-zinc-400">+{evs.length - 2} nữa</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW: AGENDA & TIMELINE */}
      {(view === 'Agenda' || view === 'Timeline') && (
        <div className="bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5">
          <h2 className="font-semibold text-sm mb-4">
            {view === 'Agenda' ? 'Danh sách Sự kiện Theo Thứ Tự Thời Gian' : 'Timeline Toàn Hệ Thống'}
          </h2>
          <div className="space-y-2.5">
            {filteredEvents.map((ev) => (
              <div
                key={ev.id}
                onClick={() => openEditModal(ev)}
                className="cursor-pointer p-3.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover:border-indigo-400 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 font-mono text-xs font-semibold">
                    {ev.date} · {ev.startTime}–{ev.endTime}
                  </span>
                  <div>
                    <div className="text-xs sm:text-sm font-semibold">{ev.title}</div>
                    <div className="text-[11px] text-zinc-500">
                      {ev.category} · {ev.location || 'Không rõ địa điểm'} · Nguồn: {ev.source}
                    </div>
                  </div>
                </div>
                <VerificationBadge status={ev.verificationStatus} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CREATE / EDIT EVENT MODAL */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={saveEvent}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#151821] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">
                {editingEvent ? 'Chi tiết & Chỉnh sửa Sự kiện' : 'Tạo Sự kiện Mới'}
              </h3>
              <button type="button" onClick={() => setShowEventModal(false)}>
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            {editingEvent?.isFixed && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs">
                Đây là lịch học/thi cố định từ HUB. Chỉ chỉnh sửa khi có thông báo điều chỉnh chính thức.
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium block mb-1">Tiêu đề sự kiện *</label>
                <input
                  required
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                  placeholder="VD: Nhóm thảo luận ITS304..."
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-medium block mb-1">Ngày</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">Bắt đầu</label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">Kết thúc</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium block mb-1">Danh mục</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Địa điểm / Link</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                    placeholder="Thủ Đức / Hàm Nghi / Meet"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFixed}
                  onChange={(e) => setForm({ ...form, isFixed: e.target.checked })}
                />
                <span>Khóa sự kiện cố định (AI Auto-Plan không được phép di dời)</span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              {editingEvent ? (
                <button
                  type="button"
                  onClick={() => deleteEvent(editingEvent)}
                  className="flex items-center gap-1 text-xs text-rose-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa sự kiện
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Xác nhận & Lưu
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* GOOGLE CALENDAR INTEGRATION STATUS MODAL (HONEST GOVERNANCE - NO FAKE SYNC) */}
      {showGCalModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#151821] border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">Google Calendar Two-Way Sync</h3>
              <button onClick={() => setShowGCalModal(false)}>
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>
            <VerificationBadge status="NEEDS_VERIFICATION" />
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Trạng thái: <strong>NEEDS_API_CREDENTIALS</strong>. Eunoia OS tuân thủ nguyên tắc không giả lập đồng bộ khi chưa được cấp quyền OAuth 2.0 hợp lệ (`GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`).
            </p>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs space-y-1">
              <div className="font-semibold">Khả năng sẵn sàng khi kết nối OAuth:</div>
              <div>• Import / Export sự kiện chuẩn `.ics` hoặc Google Calendar API v3</div>
              <div>• Phát hiện xung đột trước khi ghi đè lịch học cố định HUB</div>
              <div>• Thu hồi quyền truy cập (Revoke) bất kỳ lúc nào</div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setShowGCalModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-indigo-600 text-white text-xs font-semibold"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 3: MY TASKS — MULTI-VIEW PRODUCTIVITY ENGINE
 * ============================================================================
 */
function TasksModule({ db, setDb, hcmClock, recordAudit, showToast }) {
  const [viewMode, setViewMode] = useState('List'); // List | Kanban | Matrix | Table
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [newTitle, setNewTitle] = useState('');
  const [newDeadline, setNewDeadline] = useState(addDaysISO(hcmClock.isoDate, 3));
  const [newPriority, setNewPriority] = useState('High');
  const [newMinutes, setNewMinutes] = useState(60);
  const [newCourse, setNewCourse] = useState('');

  const statuses = ['Inbox', 'Backlog', 'Todo', 'In Progress', 'Waiting', 'Done'];

  const visibleTasks = useMemo(() => {
    return db.tasks.filter((t) => {
      if (t.status === 'Archived') return false;
      if (statusFilter === 'ACTIVE') return t.status !== 'Done';
      if (statusFilter === 'DONE') return t.status === 'Done';
      return t.status === statusFilter;
    });
  }, [db.tasks, statusFilter]);

  const addTask = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const task = {
      id: 'tsk_' + Date.now(),
      title: newTitle.trim(),
      description: '',
      category: newCourse ? 'University' : 'Personal',
      priority: newPriority,
      deadline: newDeadline,
      estimatedMinutes: Number(newMinutes) || 60,
      status: 'Todo',
      courseCode: newCourse || null,
      projectId: null,
      scheduledSlot: null,
      subtasks: []
    };
    setDb((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    setNewTitle('');
    showToast('Đã thêm công việc mới.', 'success');
  };

  const updateTaskStatus = (id, status) => {
    setDb((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status } : t))
    }));
  };

  const scheduleTaskToCalendar = (task) => {
    const newEv = {
      id: 'evt_tsk_' + Date.now(),
      title: `[Task] ${task.title}`,
      description: `Phân bổ từ My Tasks (Thời lượng dự kiến: ${task.estimatedMinutes} phút)`,
      date: task.deadline >= hcmClock.isoDate ? hcmClock.isoDate : task.deadline,
      startTime: '19:30',
      endTime: '20:30',
      location: 'Focus Block',
      category: task.courseCode ? 'Assignment' : 'Focus Time',
      priority: task.priority,
      status: 'CONFIRMED',
      isFixed: false,
      recurrence: 'Một lần',
      courseCode: task.courseCode,
      projectId: task.projectId,
      source: 'Task-to-Event Scheduler',
      verificationStatus: 'CONFIRMED'
    };
    setDb((prev) => ({ ...prev, events: [...prev.events, newEv] }));
    showToast('Đã đưa task vào khung 19:30 hôm nay trên Calendar.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">My Tasks — Flexible Execution</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Quản lý công việc đa góc nhìn (List, Kanban, Priority Matrix, Table) liên kết học phần & dự án.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1 border border-zinc-200/70 dark:border-zinc-800">
          {[
            { id: 'List', icon: ListTodo },
            { id: 'Kanban', icon: Kanban },
            { id: 'Matrix', icon: Grid },
            { id: 'Table', icon: Table2 }
          ].map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                onClick={() => setViewMode(m.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                  viewMode === m.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.id}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Add Task Bar */}
      <form
        onSubmit={addTask}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-white dark:bg-[#14161D] p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 text-xs"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Thêm công việc mới (VD: Ôn tập chương 3 Cơ sở dữ liệu ITS302)..."
          className="sm:col-span-5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent outline-none"
        />
        <select
          value={newCourse}
          onChange={(e) => setNewCourse(e.target.value)}
          className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
        >
          <option value="">Không gắn môn</option>
          {db.courses
            .filter((c) => c.status === 'REGISTERED')
            .map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
        </select>
        <input
          type="date"
          value={newDeadline}
          onChange={(e) => setNewDeadline(e.target.value)}
          className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
        />
        <select
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value)}
          className="sm:col-span-1 px-2 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
        >
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <button
          type="submit"
          className="sm:col-span-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Task</span>
        </button>
      </form>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: 'ACTIVE', label: 'Đang mở' },
          { id: 'Todo', label: 'Todo' },
          { id: 'In Progress', label: 'In Progress' },
          { id: 'Backlog', label: 'Backlog' },
          { id: 'DONE', label: 'Hoàn thành' }
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setStatusFilter(f.id)}
            className={`px-3 py-1.5 rounded-xl font-medium border ${
              statusFilter === f.id
                ? 'bg-zinc-900 text-white dark:bg-indigo-600 border-transparent'
                : 'bg-white dark:bg-[#14161D] border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* VIEW: LIST */}
      {viewMode === 'List' && (
        <div className="space-y-2.5">
          {visibleTasks.map((t) => (
            <div
              key={t.id}
              className="p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() => updateTaskStatus(t.id, t.status === 'Done' ? 'Todo' : 'Done')}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    t.status === 'Done'
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-zinc-300 dark:border-zinc-600'
                  }`}
                >
                  {t.status === 'Done' && <Check className="w-3.5 h-3.5" />}
                </button>
                <div>
                  <div className={`text-sm font-semibold ${t.status === 'Done' ? 'line-through text-zinc-400' : ''}`}>
                    {t.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-zinc-500">
                    <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-medium">{t.priority}</span>
                    <span>Hạn: {t.deadline}</span>
                    <span>· ~{t.estimatedMinutes}p</span>
                    {t.courseCode && (
                      <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold">
                        {t.courseCode}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={t.status}
                  onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent text-xs"
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => scheduleTaskToCalendar(t)}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  title="Đưa lên Calendar"
                >
                  + Lịch
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VIEW: KANBAN */}
      {viewMode === 'Kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {['Backlog', 'Todo', 'In Progress', 'Done'].map((col) => {
            const colTasks = db.tasks.filter((t) => t.status === col);
            return (
              <div
                key={col}
                className="p-3.5 rounded-2xl bg-zinc-100/70 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 min-h-[320px]"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-zinc-200 dark:border-zinc-800">
                  <span className="text-xs font-semibold">{col}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-zinc-800 font-mono">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-xl bg-white dark:bg-[#14161D] border border-zinc-200 dark:border-zinc-800 shadow-2xs text-xs space-y-2"
                    >
                      <div className="font-semibold leading-snug">{t.title}</div>
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span>{t.deadline}</span>
                        <span>{t.priority}</span>
                      </div>
                      <div className="flex gap-1 pt-1">
                        {col !== 'Done' && (
                          <button
                            onClick={() =>
                              updateTaskStatus(t.id, col === 'Backlog' ? 'Todo' : col === 'Todo' ? 'In Progress' : 'Done')
                            }
                            className="text-[11px] px-2 py-1 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-medium"
                          >
                            Chuyển bước tiếp →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW: MATRIX (EISENHOWER) */}
      {viewMode === 'Matrix' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { title: '1. Khẩn cấp & Quan trọng (Urgent)', filter: (t) => t.priority === 'Urgent' },
            { title: '2. Quan trọng & Lên kế hoạch (High)', filter: (t) => t.priority === 'High' },
            { title: '3. Trung bình / Điều phối (Medium)', filter: (t) => t.priority === 'Medium' },
            { title: '4. Dự phòng / Dài hạn (Low)', filter: (t) => t.priority === 'Low' }
          ].map((quad, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80"
            >
              <h3 className="font-semibold text-xs mb-3">{quad.title}</h3>
              <div className="space-y-2">
                {visibleTasks.filter(quad.filter).map((t) => (
                  <div key={t.id} className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs flex justify-between">
                    <span className="font-medium">{t.title}</span>
                    <span className="text-zinc-500 font-mono">{t.deadline}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VIEW: TABLE */}
      {viewMode === 'Table' && (
        <div className="overflow-x-auto bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
              <tr>
                <th className="p-3.5">Công việc</th>
                <th className="p-3.5">Học phần</th>
                <th className="p-3.5">Ưu tiên</th>
                <th className="p-3.5">Deadline</th>
                <th className="p-3.5">Thời lượng</th>
                <th className="p-3.5">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
              {visibleTasks.map((t) => (
                <tr key={t.id}>
                  <td className="p-3.5 font-medium">{t.title}</td>
                  <td className="p-3.5">{t.courseCode || '—'}</td>
                  <td className="p-3.5">{t.priority}</td>
                  <td className="p-3.5 font-mono">{t.deadline}</td>
                  <td className="p-3.5">{t.estimatedMinutes}p</td>
                  <td className="p-3.5">{t.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 4: HUB ACADEMIC INTELLIGENCE PLANNER (ALL 16 CAPABILITIES)
 * ============================================================================
 */
function AcademicPlannerModule({ db, setDb, academicStats, recordAudit, showToast }) {
  const [subTab, setSubTab] = useState('overview');
  // Sub-tabs cover all 16 sub-modules cleanly:
  // overview | curriculum | gpa | electives_thesis | exams | conduct | certificates

  // --- GPA Calculator & Simulator State ---
  const [selectedCourseCode, setSelectedCourseCode] = useState('ITS304');
  const [calcInputs, setCalcInputs] = useState({
    attendance: 10,
    group: 8,
    midterm: 8.1,
    final: 9,
    wAttendance: 10,
    wGroup: 20,
    wMidterm: 20,
    wFinal: 50
  });

  // Load course scores into calculator when user picks a course
  const selectCourseForCalc = (code) => {
    setSelectedCourseCode(code);
    const c = db.courses.find((item) => item.code === code);
    if (c) {
      setCalcInputs({
        attendance: c.scores?.attendance ?? 10,
        group: c.scores?.group ?? 8,
        midterm: c.scores?.midterm ?? 8.1,
        final: c.scores?.final ?? 9,
        wAttendance: c.weights?.attendance ?? 10,
        wGroup: c.weights?.group ?? 20,
        wMidterm: c.weights?.midterm ?? 20,
        wFinal: c.weights?.final ?? 50
      });
    }
  };

  const weightSum =
    Number(calcInputs.wAttendance) +
    Number(calcInputs.wGroup) +
    Number(calcInputs.wMidterm) +
    Number(calcInputs.wFinal);

  const computedCourseResult = useMemo(() => {
    if (weightSum !== 100) return { valid: false };
    const final10 =
      (Number(calcInputs.attendance) * Number(calcInputs.wAttendance) +
        Number(calcInputs.group) * Number(calcInputs.wGroup) +
        Number(calcInputs.midterm) * Number(calcInputs.wMidterm) +
        Number(calcInputs.final) * Number(calcInputs.wFinal)) /
      100;
    const rounded10 = Math.round(final10 * 100) / 100;
    const gradeObj = mapScoreToGrade(rounded10, db.gradeScale);

    // Required Final Exam Score for targets [7.0, 8.0, 8.5, 9.0, 9.5]
    const otherWeighted =
      (Number(calcInputs.attendance) * Number(calcInputs.wAttendance) +
        Number(calcInputs.group) * Number(calcInputs.wGroup) +
        Number(calcInputs.midterm) * Number(calcInputs.wMidterm)) /
      100;
    const wFinalDecimal = Number(calcInputs.wFinal) / 100;

    const targets = [7.0, 8.0, 8.5, 9.0, 9.5].map((target) => {
      if (wFinalDecimal <= 0) return { target, needed: null, feasible: false };
      const needed = (target - otherWeighted) / wFinalDecimal;
      return {
        target,
        needed: Math.max(0, Math.round(needed * 100) / 100),
        feasible: needed <= 10.0
      };
    });

    return { valid: true, final10: rounded10, ...gradeObj, targets };
  }, [calcInputs, weightSum, db.gradeScale]);

  const saveScoresToCourse = () => {
    if (!computedCourseResult.valid) {
      showToast('Tổng tỷ trọng điểm phải bằng đúng 100%.', 'warning');
      return;
    }
    setDb((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.code === selectedCourseCode
          ? {
              ...c,
              weights: {
                attendance: Number(calcInputs.wAttendance),
                group: Number(calcInputs.wGroup),
                midterm: Number(calcInputs.wMidterm),
                final: Number(calcInputs.wFinal)
              },
              scores: {
                attendance: Number(calcInputs.attendance),
                group: Number(calcInputs.group),
                midterm: Number(calcInputs.midterm),
                final: Number(calcInputs.final)
              }
            }
          : c
      )
    }));
    showToast(`Đã lưu điểm thành phần cho học phần ${selectedCourseCode}.`, 'success');
  };

  // GPA Simulator state
  const [simCredits, setSimCredits] = useState(18);
  const [simTermGpa, setSimTermGpa] = useState(3.7);
  const [targetCumGpa, setTargetCumGpa] = useState(3.2);

  const gpaSimulation = useMemo(() => {
    const curCredits = academicStats.gradedCredits;
    const curGpa = Number(academicStats.gpa4 || 0);
    const totalCreditsAfter = curCredits + Number(simCredits);
    const projectedCumGpa =
      totalCreditsAfter > 0
        ? ((curGpa * curCredits + Number(simTermGpa) * Number(simCredits)) / totalCreditsAfter).toFixed(2)
        : '0.00';

    const remainingCredits = Math.max(1, 123 - curCredits);
    const neededAvgRemaining = (
      (Number(targetCumGpa) * 123 - curGpa * curCredits) /
      remainingCredits
    ).toFixed(2);

    return {
      projectedCumGpa,
      neededAvgRemaining,
      feasibleTarget: Number(neededAvgRemaining) <= 4.0
    };
  }, [academicStats, simCredits, simTermGpa, targetCumGpa]);

  // --- Conduct Score Activity Form ---
  const [actForm, setActForm] = useState({
    name: '',
    organizer: '',
    date: getHCMNow().isoDate,
    category: 'Volunteer',
    level: 'Cấp Trường',
    isExternal: false,
    hasStampAndSignature: false,
    criterionId: 'c_IV_1',
    proposedPoints: 4,
    evidenceNote: ''
  });

  const submitConductClaim = (e) => {
    e.preventDefault();
    if (!actForm.name.trim()) return;

    // Duplicate check
    const isDup = db.conductActivities.some(
      (a) => a.name.trim().toLowerCase() === actForm.name.trim().toLowerCase() && a.date === actForm.date
    );
    if (isDup) {
      showToast('Cảnh báo trùng lặp: Hoạt động này đã tồn tại trong hồ sơ điểm rèn luyện!', 'warning');
      return;
    }

    // External stamp/signature check
    if (actForm.isExternal && !actForm.hasStampAndSignature) {
      showToast(
        'Lưu ý quy chế HUB: Hoạt động ngoài Trường bắt buộc có chữ ký người có thẩm quyền và dấu tròn đơn vị mới được duyệt điểm chính thức!',
        'warning'
      );
    }

    const newAct = {
      id: 'act_' + Date.now(),
      ...actForm,
      proposedPoints: Number(actForm.proposedPoints),
      status: 'PENDING_CONFIRMATION'
    };

    // Add to pendingPoints respecting criterion maxPoints ceiling
    setDb((prev) => ({
      ...prev,
      conductActivities: [newAct, ...prev.conductActivities],
      conductSections: prev.conductSections.map((sec) => ({
        ...sec,
        criteria: sec.criteria.map((cr) => {
          if (cr.id !== actForm.criterionId) return cr;
          const allowedAdd = Math.max(0, cr.maxPoints - cr.confirmedPoints - cr.pendingPoints);
          const actualAdd = Math.min(Number(actForm.proposedPoints), allowedAdd);
          return { ...cr, pendingPoints: cr.pendingPoints + actualAdd };
        })
      }))
    }));
    setActForm({ ...actForm, name: '', organizer: '', evidenceNote: '' });
    showToast('Đã ghi nhận minh chứng vào hàng chờ xác nhận điểm rèn luyện.', 'success');
  };

  const confirmConductActivity = (act) => {
    if (act.isExternal && !act.hasStampAndSignature) {
      showToast('Không thể xác nhận chính thức: Minh chứng ngoài Trường thiếu dấu tròn & chữ ký thẩm quyền.', 'warning');
      return;
    }
    const snapshot = JSON.parse(JSON.stringify(db));
    setDb((prev) => ({
      ...prev,
      conductActivities: prev.conductActivities.map((a) =>
        a.id === act.id ? { ...a, status: 'CONFIRMED' } : a
      ),
      conductSections: prev.conductSections.map((sec) => ({
        ...sec,
        criteria: sec.criteria.map((cr) => {
          if (cr.id !== act.criterionId) return cr;
          const move = Math.min(act.proposedPoints, cr.pendingPoints);
          const nextConfirmed = Math.min(cr.maxPoints, cr.confirmedPoints + move);
          return {
            ...cr,
            confirmedPoints: nextConfirmed,
            pendingPoints: Math.max(0, cr.pendingPoints - move),
            status: 'CONFIRMED'
          };
        })
      }))
    }));
    recordAudit('CONFIRM_CONDUCT_SCORE', `Xác nhận +${act.proposedPoints}đ ĐRL cho hoạt động: ${act.name}`, snapshot);
    showToast('Đã xác nhận cộng điểm rèn luyện chính thức.', 'success');
  };

  // --- Curriculum Filter ---
  const [courseFilter, setCourseFilter] = useState('ALL');
  const filteredCourses = useMemo(() => {
    return db.courses.filter((c) => {
      if (courseFilter === 'ALL') return true;
      if (courseFilter === 'REGISTERED') return c.status === 'REGISTERED';
      if (courseFilter === 'COMPLETED') return c.status === 'COMPLETED';
      return c.block === courseFilter;
    });
  }, [db.courses, courseFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                HUB ACADEMIC INTELLIGENCE
              </span>
              <VerificationBadge status="CONFIRMED" />
              <span className="text-xs text-zinc-500">Khóa K42 · Lớp DH42HT02 · Ngành MIS</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight mt-1">
              Chương trình Đào tạo HTTT & Chuyển đổi số — HUB
            </h1>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <div className="px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-800 dark:text-sky-200">
              <strong>44 TC ĐKHP</strong> (HK01: 16 TC · HK02: 28 TC) — Trạng thái: <code>REGISTERED</code>
            </div>
          </div>
        </div>

        {/* Sub-Navigation covering all 16 HUB Academic tools */}
        <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
          {[
            { id: 'overview', label: '1. Tổng quan & Tốt nghiệp' },
            { id: 'curriculum', label: '2. CTĐT, Tiên quyết & ĐKHP' },
            { id: 'gpa', label: '3. GPA Calculator & Simulator' },
            { id: 'electives_thesis', label: '4. Tư vấn Tự chọn & Khóa luận' },
            { id: 'exams', label: '5. Lịch Thi HUB' },
            { id: 'conduct', label: '6. Điểm Rèn Luyện (2026–2027)' },
            { id: 'certificates', label: '7. Chứng chỉ & HUB AI Cert' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                subTab === tab.id
                  ? 'bg-zinc-900 text-white dark:bg-indigo-600'
                  : 'bg-zinc-100/80 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB 1: OVERVIEW & GRADUATION CHECKLIST */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Validation Issues Panel */}
          <div className="lg:col-span-6 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Kiểm toán Dữ liệu CTĐT & Quy chế K42 (Validation Issues)</span>
                </h2>
              </div>
              <p className="text-xs text-zinc-500 mb-3">
                Hệ thống tự động phát hiện các điểm mâu thuẫn hoặc thiếu căn cứ K42 trong tài liệu và không tự ý sửa đổi dữ liệu gốc.
              </p>
              <div className="space-y-3">
                {db.validationIssues.map((iss) => (
                  <div
                    key={iss.id}
                    className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/30 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-900 dark:text-amber-200">{iss.title}</span>
                      <VerificationBadge status={iss.severity} />
                    </div>
                    <p className="text-zinc-600 dark:text-zinc-400">{iss.detail}</p>
                    <div className="text-[11px] text-zinc-500">Nguồn: {iss.source}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Graduation Checklist */}
          <div className="lg:col-span-6">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm">Graduation Checklist — Khóa K42 (MIS)</h2>
                <VerificationBadge status="NEEDS_VERIFICATION" />
              </div>

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-800 dark:text-rose-200">
                <strong>Kết luận quản trị:</strong> Chưa đủ điều kiện tốt nghiệp và chưa đủ căn cứ quy chế K42 để tự động kết luận. Mọi tiêu chí dưới đây đều gắn nguồn đối chiếu.
              </div>

              <div className="space-y-2 text-xs">
                {[
                  {
                    label: 'Tổng số tín chỉ tích lũy (Mục tiêu CTĐT: 123 TC)',
                    value: `${academicStats.completedCredits} TC tích lũy · ${academicStats.totalRegisteredCredits} TC đang ĐKHP (REGISTERED)`,
                    status: 'NEEDS_VERIFICATION'
                  },
                  {
                    label: 'Khối kiến thức bắt buộc (96 TC) & Tự chọn tối thiểu (27 TC)',
                    value: 'Cần xác minh phân bổ nhóm tự chọn và mã trùng ITS754',
                    status: 'CONFLICT'
                  },
                  {
                    label: 'Thực tập cuối khóa (INT703 — 3 TC)',
                    value: 'Chưa thực hiện (Tiên quyết: ITS339)',
                    status: 'NEEDS_VERIFICATION'
                  },
                  {
                    label: 'Khóa luận tốt nghiệp (REP703 — 9 TC) hoặc 3 môn thay thế (9 TC)',
                    value: 'Chưa chọn phương án · Cần xác minh điều kiện GPA K42',
                    status: 'NEEDS_VERIFICATION'
                  },
                  {
                    label: 'Chuẩn đầu ra Ngoại ngữ & Tin học K42',
                    value: 'Chưa nộp chứng chỉ · Không dùng ngưỡng K41 thay thế',
                    status: 'NEEDS_VERIFICATION'
                  },
                  {
                    label: 'Điểm rèn luyện toàn khóa & Nghĩa vụ học phí',
                    value: `Năm học 2026–2027 hiện tại: ${academicStats.confirmedConduct}/100đ xác nhận`,
                    status: 'CONFIRMED'
                  }
                ].map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold">{row.label}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{row.value}</div>
                    </div>
                    <VerificationBadge status={row.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CURRICULUM, PREREQUISITES & COURSE MANAGER */}
      {subTab === 'curriculum' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#14161D] p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: `Tất cả (${db.courses.length})` },
                { id: 'REGISTERED', label: 'Đang ĐKHP 2026–2027 (19 môn / 44 TC)' },
                { id: 'Đại cương', label: 'Khối Đại cương' },
                { id: 'Cơ sở ngành', label: 'Khối Cơ sở ngành' },
                { id: 'Ngành & Chuyên ngành', label: 'Khối Ngành & Chuyên ngành' },
                { id: 'Thực tập & Tốt nghiệp', label: 'Thực tập & Tốt nghiệp' }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setCourseFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl font-medium ${
                    courseFilter === f.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                <tr>
                  <th className="p-3.5">Mã HP</th>
                  <th className="p-3.5">Tên học phần</th>
                  <th className="p-3.5">TC</th>
                  <th className="p-3.5">Khối kiến thức</th>
                  <th className="p-3.5">Tiên quyết</th>
                  <th className="p-3.5">Học kỳ</th>
                  <th className="p-3.5">Trạng thái</th>
                  <th className="p-3.5">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                {filteredCourses.map((c) => {
                  const hasScores =
                    c.scores?.attendance !== null &&
                    c.scores?.group !== null &&
                    c.scores?.midterm !== null &&
                    c.scores?.final !== null;
                  const final10 = hasScores
                    ? (
                        (c.scores.attendance * c.weights.attendance +
                          c.scores.group * c.weights.group +
                          c.scores.midterm * c.weights.midterm +
                          c.scores.final * c.weights.final) /
                        100
                      ).toFixed(2)
                    : null;

                  return (
                    <tr key={c.code} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="p-3.5 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {c.code}
                      </td>
                      <td className="p-3.5 font-medium">
                        <div>{c.name}</div>
                        <div className="text-[10px] text-zinc-400">{c.source}</div>
                      </td>
                      <td className="p-3.5 font-semibold">{c.credits}</td>
                      <td className="p-3.5">{c.block}</td>
                      <td className="p-3.5 font-mono text-[11px]">
                        {c.prerequisites.length > 0 ? c.prerequisites.join(', ') : '—'}
                      </td>
                      <td className="p-3.5">{c.semester}</td>
                      <td className="p-3.5">
                        <div className="flex flex-col gap-1 items-start">
                          <VerificationBadge status={c.status} />
                          {final10 && (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              Điểm TK: {final10} ({mapScoreToGrade(Number(final10), db.gradeScale).letter})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <button
                          onClick={() => {
                            selectCourseForCalc(c.code);
                            setSubTab('gpa');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-[11px]"
                        >
                          Tính điểm
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: GPA CALCULATOR, REQUIRED FINAL EXAM SCORE & GPA SIMULATOR */}
      {subTab === 'gpa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Course Grade & Required Final Exam Calculator */}
          <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-sm flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-indigo-600" />
                  <span>Course Grade & Required Final Exam Score Calculator</span>
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Cấu hình mặc định: Chuyên cần 10% + Nhóm 20% + Giữa kỳ 20% + Cuối kỳ 50% (Có thể chỉnh theo đề cương).
                </p>
              </div>
              <select
                value={selectedCourseCode}
                onChange={(e) => selectCourseForCalc(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium"
              >
                {db.courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name} ({c.credits} TC)
                  </option>
                ))}
              </select>
            </div>

            {/* Component Inputs & Weights */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[
                { label: 'Chuyên cần', sKey: 'attendance', wKey: 'wAttendance' },
                { label: 'Bài tập nhóm', sKey: 'group', wKey: 'wGroup' },
                { label: 'Giữa kỳ', sKey: 'midterm', wKey: 'wMidterm' },
                { label: 'Cuối kỳ (KTHP)', sKey: 'final', wKey: 'wFinal' }
              ].map((item) => (
                <div key={item.sKey} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 space-y-2">
                  <div className="font-semibold">{item.label}</div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">Điểm (0–10)</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={calcInputs[item.sKey]}
                      onChange={(e) => setCalcInputs({ ...calcInputs, [item.sKey]: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">Tỷ trọng (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={calcInputs[item.wKey]}
                      onChange={(e) => setCalcInputs({ ...calcInputs, [item.wKey]: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                    />
                  </div>
                </div>
              ))}
            </div>

            {weightSum !== 100 ? (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs">
                Lỗi cấu hình tỷ trọng: Tổng tỷ trọng hiện tại là <strong>{weightSum}%</strong> (Bắt buộc bằng 100%).
              </div>
            ) : (
              <div className="space-y-4">
                {/* Calculated Output Card */}
                <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-zinc-500">Điểm tổng kết dự kiến (Thang 10)</div>
                    <div className="text-3xl font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                      {computedCourseResult.final10.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-500">Điểm chữ & Hệ 4</div>
                    <div className="text-xl font-bold mt-0.5">
                      {computedCourseResult.letter} ({computedCourseResult.point4?.toFixed(1)})
                    </div>
                  </div>
                  <button
                    onClick={saveScoresToCourse}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                  >
                    Lưu điểm vào {selectedCourseCode}
                  </button>
                </div>

                {/* Required Final Exam Score Table */}
                <div>
                  <div className="text-xs font-semibold mb-2">
                    Điểm thi Kết thúc học phần (KTHP) tối thiểu cần đạt theo mục tiêu:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    {computedCourseResult.targets.map((t) => (
                      <div
                        key={t.target}
                        className={`p-3 rounded-xl border ${
                          t.feasible
                            ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                            : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <div className="text-[11px] text-zinc-500">Mục tiêu {t.target.toFixed(1)}</div>
                        {t.feasible ? (
                          <div className="text-base font-bold mt-1 font-mono">{t.needed.toFixed(2)}đ</div>
                        ) : (
                          <div className="text-[11px] font-semibold mt-1">
                            Mục tiêu không khả thi (&gt;10)
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Multi-Scenario GPA Simulator & 13-Tier Scale Governance */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <span>GPA Simulator — Mô phỏng Kịch bản Tích lũy</span>
              </h2>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-zinc-500 block mb-1">Số tín chỉ học kỳ tới</label>
                  <input
                    type="number"
                    min="1"
                    max="35"
                    value={simCredits}
                    onChange={(e) => setSimCredits(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent font-mono"
                  />
                </div>
                <div>
                  <label className="text-zinc-500 block mb-1">GPA kỳ tới dự kiến (Hệ 4)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="4"
                    value={simTermGpa}
                    onChange={(e) => setSimTermGpa(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent font-mono"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs">
                <div className="text-zinc-600 dark:text-zinc-300">
                  GPA tích lũy sau khi hoàn thành thêm {simCredits} TC với GPA {simTermGpa}:
                </div>
                <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                  {gpaSimulation.projectedCumGpa} / 4.00
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Mục tiêu GPA tốt nghiệp (VD: Giỏi 3.20):</span>
                  <input
                    type="number"
                    step="0.1"
                    min="2.0"
                    max="4.0"
                    value={targetCumGpa}
                    onChange={(e) => setTargetCumGpa(e.target.value)}
                    className="w-20 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent font-mono text-right"
                  />
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900">
                  Cần đạt GPA trung bình{' '}
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    {gpaSimulation.neededAvgRemaining} / 4.00
                  </strong>{' '}
                  cho các tín chỉ còn lại.
                </div>
              </div>
            </div>

            {/* Grade Scale Governance Box */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Thang Quy Đổi 13 Bậc (Từ ảnh sinh viên cung cấp)</span>
                <VerificationBadge status={db.gradeScaleVerification} />
              </div>
              <p className="text-[11px] text-zinc-500">
                9.5–10: A+ (4.0) · 9.0–9.4: A (3.7) · 8.5–8.9: A- (3.4) · 8.0–8.4: B+ (3.2) · 7.5–7.9: B (3.0) · 7.0–7.4: B- (2.8)... Cần đối chiếu quy chế K42.
              </p>
              {db.gradeScaleVerification !== 'VERIFIED' && (
                <button
                  onClick={() => {
                    setDb((prev) => ({ ...prev, gradeScaleVerification: 'VERIFIED' }));
                    showToast('Đã xác nhận áp dụng thang điểm 13 bậc sau khi người dùng đối chiếu.', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-800 text-white text-[11px] font-medium"
                >
                  Xác nhận đã đối chiếu quy chế K42
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: ELECTIVE ADVISOR & THESIS VS ALTERNATIVE COURSES */}
      {subTab === 'electives_thesis' && (
        <div className="space-y-5">
          {/* Thesis vs Alternative Courses Comparison (Part 10) */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-sm flex items-center gap-2">
                  <Scale className="w-4 h-4 text-indigo-600" />
                  <span>So sánh Phương án Tốt nghiệp: Khóa luận (REP703) vs. Học phần Thay thế</span>
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Dữ liệu trích xuất từ CTĐT HTTT & CĐS (Tổng 9 tín chỉ cho mỗi phương án + 3 TC Thực tập cuối khóa INT703).
                </p>
              </div>
              <VerificationBadge status="NEEDS_VERIFICATION" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/60 space-y-2">
                <div className="font-bold text-sm text-indigo-700 dark:text-indigo-300">
                  Phương án A: REP703 — Khóa luận tốt nghiệp ngành HTTTQL (9 TC)
                </div>
                <ul className="space-y-1.5 text-zinc-600 dark:text-zinc-300 list-disc pl-4">
                  <li>
                    <strong>Cấu trúc:</strong> 01 công trình nghiên cứu / giải pháp hệ thống chuyên sâu dưới sự hướng dẫn của giảng viên.
                  </li>
                  <li>
                    <strong>Tiên quyết nhận diện:</strong> INE704 (Phương pháp NCKH), ITS339 (Phân tích & thiết kế HTTT) + điều kiện GPA tích lũy theo quy chế K42.
                  </li>
                  <li>
                    <strong>Giá trị Portfolio & Sau đại học:</strong> Rất cao nếu định hướng R&D, Thạc sĩ hoặc Product/Data chuyên sâu.
                  </li>
                  <li>
                    <strong>Rủi ro học vụ:</strong> Tập trung toàn bộ 9 TC vào một đầu điểm duy nhất.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="font-bold text-sm">
                  Phương án B: Nhóm 3 Học phần Thay thế Khóa luận (Tổng 9 TC)
                </div>
                <ul className="space-y-1.5 text-zinc-600 dark:text-zinc-300 list-disc pl-4">
                  <li>
                    <strong>ITS738 — Đồ án ngành HTTTQL (3 TC):</strong> Xây dựng sản phẩm hệ thống thông tin thực tế.
                  </li>
                  <li>
                    <strong>ITS729 — Phát triển ứng dụng di động (3 TC):</strong> Kỹ năng phát triển sản phẩm Mobile (Tiên quyết: ITS326).
                  </li>
                  <li>
                    <strong>ITS767 — Phân tích dữ liệu truyền thông số và mạng xã hội (3 TC):</strong> Data & Social Analytics (Tiên quyết: ITS711).
                  </li>
                  <li>
                    <strong>Ưu thế:</strong> Phân tán rủi ro điểm số qua 3 môn độc lập, bổ sung trực tiếp kỹ năng kỹ thuật thực chiến.
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Elective Course Advisor by Career Vector (Part 9) */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
            <h2 className="font-semibold text-sm">
              Elective & Career Track Advisor (Chỉ đề xuất học phần có thật trong CTĐT HUB)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[
                {
                  track: 'Business Analytics, Data & BI',
                  courses: ['ITS711 — Phân tích kinh doanh', 'ITS705 — Hệ quản trị CSDL', 'ITS767 — Phân tích dữ liệu truyền thông số'],
                  synergy: 'Kết hợp SQL (ITS302) + Phân tích kinh doanh (ITS711) tạo nền tảng vững cho Data Analyst / BI.'
                },
                {
                  track: 'Product Management & Digital Business',
                  courses: ['ITS701 — Chuyển đổi kinh doanh số', 'DIM706 — Marketing số', 'ITS344 — Quản trị dự án HTTT'],
                  synergy: 'Bổ trợ trực tiếp cho tư duy sản phẩm số, quản trị vòng đời dự án và tăng trưởng (Growth).'
                },
                {
                  track: 'Fintech, ERP & Enterprise Systems',
                  courses: ['BAF736 — Tiền tệ, ngân hàng & Fintech', 'ITS713 — Quản lý quy trình nghiệp vụ', 'ITS323 — Kiểm toán & kiểm soát HTTT'],
                  synergy: 'Tận dụng thế mạnh đặc thù ngành Ngân hàng – Tài chính của HUB cùng quản trị quy trình ERP.'
                }
              ].map((item, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 space-y-2">
                  <div className="font-semibold text-indigo-600 dark:text-indigo-400">{item.track}</div>
                  <div className="space-y-1 font-medium">
                    {item.courses.map((c) => (
                      <div key={c}>• {c}</div>
                    ))}
                  </div>
                  <p className="text-[11px] text-zinc-500 pt-1">{item.synergy}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: HUB EXAM SCHEDULER */}
      {subTab === 'exams' && (
        <div className="bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-sm">HUB Exam Scheduler — Quản lý Lịch Thi Dự Kiến vs. Chính Thức</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Phân biệt rõ trạng thái Preliminary (từ Excel lịch giảng/thi) và Official (từ thông báo thi chính thức).
              </p>
            </div>
            <VerificationBadge status="PRELIMINARY" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                <tr>
                  <th className="p-3">Mã HP</th>
                  <th className="p-3">Tên học phần</th>
                  <th className="p-3">Ngày thi</th>
                  <th className="p-3">Ca / Giờ</th>
                  <th className="p-3">Phòng / Cơ sở</th>
                  <th className="p-3">Hình thức</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3">Xác nhận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                {db.exams.map((ex) => (
                  <tr key={ex.id}>
                    <td className="p-3 font-mono font-semibold text-indigo-600">{ex.courseCode}</td>
                    <td className="p-3 font-medium">{ex.courseName}</td>
                    <td className="p-3 font-mono">{ex.examDate}</td>
                    <td className="p-3">
                      {ex.session} ({ex.startTime}–{ex.endTime})
                    </td>
                    <td className="p-3">
                      {ex.room} · {ex.campus}
                    </td>
                    <td className="p-3">{ex.format}</td>
                    <td className="p-3">
                      <VerificationBadge status={ex.verificationStatus} />
                    </td>
                    <td className="p-3">
                      {ex.verificationStatus !== 'OFFICIAL' && (
                        <button
                          onClick={() => {
                            setDb((prev) => ({
                              ...prev,
                              exams: prev.exams.map((item) =>
                                item.id === ex.id
                                  ? { ...item, status: 'Official', verificationStatus: 'VERIFIED' }
                                  : item
                              )
                            }));
                            showToast(`Đã xác nhận lịch thi chính thức cho ${ex.courseCode}.`, 'success');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium"
                        >
                          Xác nhận Official
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 6: CONDUCT SCORE TRACKER — ĐIỂM RÈN LUYỆN HUB 2026–2027 */}
      {subTab === 'conduct' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 Cols: 5 Official Sections & Sub-Criteria */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <h2 className="font-semibold text-sm">Phiếu Đánh Giá Kết Quả Rèn Luyện HUB (2026–2027)</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Tổng điểm tối đa 100đ · Tự động kiểm tra trần từng tiêu chí & yêu cầu dấu tròn ngoài Trường.
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
                    {academicStats.confirmedConduct} / 100 điểm
                  </div>
                  <div className="text-[11px] text-amber-600">
                    Chờ xác nhận: +{academicStats.pendingConduct}đ
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {db.conductSections.map((sec) => {
                  const secConfirmed = sec.criteria.reduce((s, c) => s + c.confirmedPoints, 0);
                  const secPending = sec.criteria.reduce((s, c) => s + c.pendingPoints, 0);
                  return (
                    <div key={sec.id} className="p-4 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-xs sm:text-sm">
                          Mục {sec.code}. {sec.title}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-bold shrink-0">
                          {secConfirmed} (+{secPending}) / {sec.maxPoints}đ
                        </span>
                      </div>

                      <div className="space-y-2">
                        {sec.criteria.map((cr) => (
                          <div
                            key={cr.id}
                            className="p-3 rounded-lg bg-white dark:bg-[#14161D] border border-zinc-200/60 dark:border-zinc-800 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-medium">{cr.name}</span>
                              <span className="font-mono font-bold shrink-0">
                                {cr.confirmedPoints}
                                {cr.pendingPoints > 0 ? ` (+${cr.pendingPoints})` : ''} / {cr.maxPoints}đ
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-500 mt-1">{cr.rule}</div>
                            <div className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5">
                              Minh chứng: {cr.evidenceReq}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Activity Portfolio Claim & Evidence Verification */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={submitConductClaim}
              className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 text-xs"
            >
              <h3 className="font-semibold text-sm">Ghi nhận Hoạt động & Minh chứng Điểm Rèn Luyện</h3>

              <div>
                <label className="font-medium block mb-1">Tên hoạt động / Thành tích *</label>
                <input
                  required
                  type="text"
                  value={actForm.name}
                  onChange={(e) => setActForm({ ...actForm, name: e.target.value })}
                  placeholder="VD: Hiến máu tình nguyện đợt 1 / Tình nguyện Xuân tình nguyện..."
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium block mb-1">Đơn vị tổ chức</label>
                  <input
                    type="text"
                    value={actForm.organizer}
                    onChange={(e) => setActForm({ ...actForm, organizer: e.target.value })}
                    placeholder="Đoàn Trường HUB / Hội CTĐ..."
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">Ngày tham gia</label>
                  <input
                    type="date"
                    value={actForm.date}
                    onChange={(e) => setActForm({ ...actForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium block mb-1">Ánh xạ Tiêu chí Phiếu ĐRL 2026–2027</label>
                <select
                  value={actForm.criterionId}
                  onChange={(e) => setActForm({ ...actForm, criterionId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  {db.conductSections.flatMap((s) =>
                    s.criteria.map((c) => (
                      <option key={c.id} value={c.id}>
                        [{s.code}] {c.name.slice(0, 65)}... (Max {c.maxPoints}đ)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-medium block mb-1">Điểm đề xuất cộng</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={actForm.proposedPoints}
                    onChange={(e) => setActForm({ ...actForm, proposedPoints: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium block mb-1">Cấp tổ chức</label>
                  <select
                    value={actForm.level}
                    onChange={(e) => setActForm({ ...actForm, level: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    <option>Cấp Khoa / CLB</option>
                    <option>Cấp Trường (HUB)</option>
                    <option>Cấp Tỉnh / Thành phố</option>
                    <option>Cấp Quốc gia / Quốc tế</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={actForm.isExternal}
                  onChange={(e) => setActForm({ ...actForm, isExternal: e.target.checked })}
                />
                <span>Hoạt động do đơn vị NGOÀI Trường HUB tổ chức</span>
              </label>

              {actForm.isExternal && (
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={actForm.hasStampAndSignature}
                    onChange={(e) => setActForm({ ...actForm, hasStampAndSignature: e.target.checked })}
                  />
                  <span>
                    Xác nhận minh chứng có đủ <strong>chữ ký người có thẩm quyền và dấu tròn đơn vị</strong>
                  </span>
                </label>
              )}

              <input
                type="text"
                value={actForm.evidenceNote}
                onChange={(e) => setActForm({ ...actForm, evidenceNote: e.target.value })}
                placeholder="Ghi chú link minh chứng / số quyết định / mã giấy chứng nhận..."
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
              />

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
              >
                Đưa vào Hàng chờ Xác nhận Điểm Rèn Luyện
              </button>
            </form>

            {/* Activity Portfolio & Pending Confirmations */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 text-xs">
              <h3 className="font-semibold text-sm">Danh mục Hoạt động & Xác nhận Minh chứng</h3>
              <div className="space-y-2.5">
                {db.conductActivities.map((act) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold">{act.name}</span>
                      <VerificationBadge status={act.status} />
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {act.organizer} · {act.date} · Đề xuất: +{act.proposedPoints}đ
                    </div>
                    {act.status !== 'CONFIRMED' && (
                      <button
                        onClick={() => confirmConductActivity(act)}
                        className="mt-1 px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
                      >
                        Xác nhận cộng +{act.proposedPoints}đ
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 7: CERTIFICATES & HUB AI HIGHER EDUCATION CERTIFICATE */}
      {subTab === 'certificates' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {db.certificates.map((cert) => (
            <div
              key={cert.id}
              className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col justify-between space-y-4 text-xs"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                    {cert.type}
                  </span>
                  <VerificationBadge status={cert.status} />
                </div>
                <h3 className="font-semibold text-sm">{cert.name}</h3>
                <div className="text-zinc-500">Đơn vị cấp: {cert.issuer}</div>
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800">
                  <strong>Điều kiện yêu cầu:</strong> {cert.requiredLevel}
                </div>
                <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">{cert.notes}</p>
              </div>

              <button
                onClick={() => {
                  setDb((prev) => ({
                    ...prev,
                    certificates: prev.certificates.map((c) =>
                      c.id === cert.id ? { ...c, status: 'VERIFIED' } : c
                    )
                  }));
                  showToast(`Đã xác minh trạng thái quy định cho: ${cert.name}`, 'success');
                }}
                className="w-full py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 font-medium"
              >
                Đánh dấu đã đối chiếu thông báo K42
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 5: EVENTS & OPPORTUNITIES INTELLIGENCE (AI RANKING + TO-CALENDAR)
 * ============================================================================
 */
function OpportunitiesModule({ db, setDb, hcmClock, recordAudit, showToast }) {
  const [filterTier, setFilterTier] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newOpp, setNewOpp] = useState({
    title: '',
    category: 'Business Case Competition',
    organizer: '',
    deadline: addDaysISO(hcmClock.isoDate, 10),
    award: '',
    officialUrl: ''
  });

  const filteredOpps = useMemo(() => {
    return db.opportunities.filter((o) => filterTier === 'ALL' || o.tier === filterTier);
  }, [db.opportunities, filterTier]);

  const convertOppToProjectAndCalendar = (opp) => {
    const snapshot = JSON.parse(JSON.stringify(db));
    const projId = 'proj_opp_' + Date.now();
    const newProj = {
      id: projId,
      title: opp.title,
      category: opp.category,
      objective: `Chuẩn bị hồ sơ & giải pháp tham gia ${opp.title} (${opp.organizer}).`,
      status: 'Active',
      deadline: opp.deadline,
      riskLevel: 'Low',
      members: ['Bạn (Lead)'],
      milestones: [
        { id: 'ms_o1_' + Date.now(), title: 'Hoàn tất đăng ký & Lập đội', dueDate: opp.deadline, completed: false }
      ]
    };

    const newTask = {
      id: 'tsk_opp_' + Date.now(),
      title: `Đăng ký & Chuẩn bị hồ sơ: ${opp.title}`,
      description: `Nguồn: ${opp.officialUrl}. Giải thưởng: ${opp.award}`,
      category: 'Competition',
      priority: 'High',
      deadline: opp.deadline,
      estimatedMinutes: 120,
      status: 'Todo',
      courseCode: null,
      projectId: projId,
      scheduledSlot: null,
      subtasks: []
    };

    const newEv = {
      id: 'evt_opp_' + Date.now(),
      title: `[Deadline] ${opp.title}`,
      description: `Hạn chót nộp hồ sơ cuộc thi / cơ hội`,
      date: opp.deadline,
      startTime: '20:00',
      endTime: '21:00',
      location: opp.officialUrl || 'Online',
      category: 'Competition',
      priority: 'High',
      status: 'CONFIRMED',
      isFixed: false,
      recurrence: 'Một lần',
      courseCode: null,
      projectId: projId,
      source: 'Opportunity-to-Calendar Engine',
      verificationStatus: 'CONFIRMED'
    };

    setDb((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      tasks: [newTask, ...prev.tasks],
      events: [...prev.events, newEv]
    }));

    recordAudit('OPPORTUNITY_TO_PROJECT', `Tạo Project, Task và Deadline lịch cho: ${opp.title}`, snapshot);
    showToast('Đã tạo Project, Task chuẩn bị và gắn Deadline lên Calendar!', 'success');
  };

  const handleAddOpp = (e) => {
    e.preventDefault();
    if (!newOpp.title.trim()) return;
    const item = {
      id: 'opp_' + Date.now(),
      ...newOpp,
      format: 'Cần xác minh',
      cost: 'Miễn phí',
      skills: ['Product Management', 'Business Analytics'],
      status: 'Open',
      verificationStatus: 'NEEDS_VERIFICATION',
      fitScore: 86,
      tier: 'Worth Exploring',
      aiReason: 'Được người dùng lưu thủ công để theo dõi.'
    };
    setDb((prev) => ({ ...prev, opportunities: [item, ...prev.opportunities] }));
    setShowAddModal(false);
    showToast('Đã lưu cơ hội mới vào danh sách theo dõi.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Events & Opportunities Intelligence</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Xếp hạng cơ hội theo hồ sơ MIS · Product · Data Analytics · Fintech · Social Impact (Tối đa 8 cơ hội nổi bật).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'Apply Now', 'Worth Exploring', 'Watch Next Season'].map((t) => (
            <button
              key={t}
              onClick={() => setFilterTier(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                filterTier === t
                  ? 'bg-zinc-900 text-white dark:bg-indigo-600 border-transparent'
                  : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              {t === 'ALL' ? 'Tất cả' : t}
            </button>
          ))}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm cơ hội</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredOpps.slice(0, 8).map((opp) => (
          <div
            key={opp.id}
            className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                  {opp.tier} · Profile Fit {opp.fitScore}%
                </span>
                <VerificationBadge status={opp.verificationStatus} />
              </div>

              <h3 className="font-semibold text-base">{opp.title}</h3>
              <div className="text-xs text-zinc-500">
                Đơn vị tổ chức: <strong className="text-zinc-700 dark:text-zinc-300">{opp.organizer}</strong> · {opp.format}
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800 text-xs space-y-1">
                <div>
                  <strong>Hạn đăng ký:</strong> <span className="font-mono text-rose-600 dark:text-rose-400">{opp.deadline}</span> ({opp.status})
                </div>
                <div>
                  <strong>Giải thưởng / Quyền lợi:</strong> {opp.award}
                </div>
                <div className="text-indigo-600 dark:text-indigo-400 pt-1">
                  <strong>AI Phân tích:</strong> {opp.aiReason}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {opp.skills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[11px]">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-200/70 dark:border-zinc-800">
              <a
                href={opp.officialUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-indigo-600"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Nguồn chính thức</span>
              </a>

              <button
                onClick={() => convertOppToProjectAndCalendar(opp)}
                className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:opacity-90"
              >
                + Tạo Project & Gắn Lịch
              </button>
            </div>
          </div>
        ))}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddOpp}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#151821] border border-zinc-200 dark:border-zinc-800 p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm">Thêm Cơ hội / Cuộc thi Mới</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              type="text"
              placeholder="Tên chương trình / cuộc thi *"
              value={newOpp.title}
              onChange={(e) => setNewOpp({ ...newOpp, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
            />
            <input
              type="text"
              placeholder="Đơn vị tổ chức"
              value={newOpp.organizer}
              onChange={(e) => setNewOpp({ ...newOpp, organizer: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
            />
            <input
              type="date"
              value={newOpp.deadline}
              onChange={(e) => setNewOpp({ ...newOpp, deadline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
            />
            <input
              type="text"
              placeholder="Giải thưởng / Quyền lợi"
              value={newOpp.award}
              onChange={(e) => setNewOpp({ ...newOpp, award: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
            />
            <input
              type="url"
              placeholder="Link nguồn chính thức (https://...)"
              value={newOpp.officialUrl}
              onChange={(e) => setNewOpp({ ...newOpp, officialUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold">
              Lưu Cơ Hội
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 6: PROJECTS WORKSPACE
 * ============================================================================
 */
function ProjectsModule({ db, setDb, showToast }) {
  const [selectedProjId, setSelectedProjId] = useState(db.projects[0]?.id || null);
  const [newProjTitle, setNewProjTitle] = useState('');

  const activeProj = db.projects.find((p) => p.id === selectedProjId) || db.projects[0];

  const toggleMilestone = (projId, msId) => {
    setDb((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projId
          ? {
              ...p,
              milestones: p.milestones.map((m) => (m.id === msId ? { ...m, completed: !m.completed } : m))
            }
          : p
      )
    }));
  };

  const createProject = (e) => {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    const p = {
      id: 'proj_' + Date.now(),
      title: newProjTitle.trim(),
      category: 'Personal Initiative',
      objective: 'Mục tiêu đang cập nhật',
      status: 'Active',
      deadline: addDaysISO(getHCMNow().isoDate, 30),
      riskLevel: 'Low',
      members: ['Bạn'],
      milestones: [{ id: 'ms_' + Date.now(), title: 'Khởi động & Lập kế hoạch', dueDate: addDaysISO(getHCMNow().isoDate, 7), completed: false }]
    };
    setDb((prev) => ({ ...prev, projects: [p, ...prev.projects] }));
    setSelectedProjId(p.id);
    setNewProjTitle('');
    showToast('Đã tạo không gian dự án mới.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Projects Workspace</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Liên kết mục tiêu, milestones, công việc thực thi và lịch trình cho từng dự án.
          </p>
        </div>
        <form onSubmit={createProject} className="flex gap-2">
          <input
            type="text"
            value={newProjTitle}
            onChange={(e) => setNewProjTitle(e.target.value)}
            placeholder="Tên dự án mới..."
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent text-xs"
          />
          <button type="submit" className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
            + Tạo Project
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5">
          {db.projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedProjId(p.id)}
              className={`w-full text-left p-4 rounded-2xl border transition-all ${
                activeProj?.id === p.id
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-500'
                  : 'bg-white dark:bg-[#14161D] border-zinc-200/80 dark:border-zinc-800/80'
              }`}
            >
              <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">{p.category}</div>
              <div className="font-semibold text-sm mt-0.5">{p.title}</div>
              <div className="text-[11px] text-zinc-500 mt-1">Deadline: {p.deadline} · Risk: {p.riskLevel}</div>
            </button>
          ))}
        </div>

        {activeProj && (
          <div className="lg:col-span-8 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
            <div>
              <span className="text-xs text-indigo-600 font-semibold">{activeProj.category}</span>
              <h2 className="text-lg font-bold mt-0.5">{activeProj.title}</h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{activeProj.objective}</p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold">Milestones & Cột mốc dự án</div>
              {activeProj.milestones.map((ms) => (
                <div
                  key={ms.id}
                  onClick={() => toggleMilestone(activeProj.id, ms.id)}
                  className="cursor-pointer p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        ms.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-zinc-400'
                      }`}
                    >
                      {ms.completed && <Check className="w-3 h-3" />}
                    </div>
                    <span className={ms.completed ? 'line-through text-zinc-400' : 'font-medium'}>{ms.title}</span>
                  </div>
                  <span className="font-mono text-zinc-500">{ms.dueDate}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold">Công việc liên kết ({db.tasks.filter((t) => t.projectId === activeProj.id).length})</div>
              {db.tasks
                .filter((t) => t.projectId === activeProj.id)
                .map((t) => (
                  <div key={t.id} className="p-3 rounded-xl border border-zinc-200/60 dark:border-zinc-800 text-xs flex justify-between">
                    <span>{t.title}</span>
                    <span className="text-zinc-500">{t.status}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 7: DIGITAL BULLET JOURNAL
 * ============================================================================
 */
function JournalModule({ db, setDb, hcmClock, showToast }) {
  const [tab, setTab] = useState('Daily Log');
  const [highlights, setHighlights] = useState('');
  const [reflection, setReflection] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');

  const saveEntry = (e) => {
    e.preventDefault();
    if (!highlights.trim() && !reflection.trim()) return;
    const entry = {
      id: 'jrn_' + Date.now(),
      date: hcmClock.isoDate,
      type: tab,
      mood: 'Chủ động',
      highlights: highlights.trim(),
      reflection: reflection.trim(),
      lessonsLearned: lessonsLearned.trim()
    };
    setDb((prev) => ({ ...prev, journalEntries: [entry, ...prev.journalEntries] }));
    setHighlights('');
    setReflection('');
    setLessonsLearned('');
    showToast(`Đã lưu ${tab} vào Digital Bullet Journal.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Digital Bullet Journal</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Nhật ký tư duy, tổng kết tuần/tháng và bộ sưu tập ý tưởng cá nhân.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1">
          {['Daily Log', 'Weekly Review', 'Monthly Log', 'Collections'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                tab === t ? 'bg-white dark:bg-zinc-800 shadow-2xs' : 'text-zinc-500'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'Collections' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {db.journalCollections.map((col) => (
            <div key={col.id} className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5 text-xs">
              <h3 className="font-semibold text-sm">{col.title}</h3>
              <ul className="space-y-1.5 list-disc pl-4 text-zinc-600 dark:text-zinc-300">
                {col.items.map((it, idx) => (
                  <li key={idx}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={saveEntry}
            className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 text-xs"
          >
            <h2 className="font-semibold text-sm">Ghi chép {tab} ({hcmClock.isoDate})</h2>
            <div>
              <label className="font-medium block mb-1">Điểm nhấn / Thành tựu chính</label>
              <textarea
                rows="2"
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                placeholder="Hôm nay / tuần này điều gì tiến triển tốt nhất?"
              />
            </div>
            <div>
              <label className="font-medium block mb-1">Suy ngẫm & Vấn đề cần cải thiện</label>
              <textarea
                rows="3"
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
                placeholder="Ghi lại góc nhìn, trở ngại hoặc ý tưởng điều chỉnh..."
              />
            </div>
            <div>
              <label className="font-medium block mb-1">Bài học rút ra (Lessons Learned)</label>
              <input
                type="text"
                value={lessonsLearned}
                onChange={(e) => setLessonsLearned(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold">
              Lưu Nhật Ký
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {db.journalEntries.map((en) => (
              <div key={en.id} className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">{en.type}</span>
                  <span className="font-mono text-zinc-500">{en.date}</span>
                </div>
                <p className="font-medium text-sm">{en.highlights}</p>
                <p className="text-zinc-600 dark:text-zinc-400">{en.reflection}</p>
                {en.lessonsLearned && (
                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-[11px]">
                    <strong>Bài học:</strong> {en.lessonsLearned}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 8: GOALS & HABITS
 * ============================================================================
 */
function GoalsHabitsModule({ db, setDb, hcmClock, showToast }) {
  const toggleHabitToday = (habId) => {
    const today = hcmClock.isoDate;
    setDb((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habId) return h;
        const exists = h.completedDates.includes(today);
        const nextDates = exists
          ? h.completedDates.filter((d) => d !== today)
          : [...h.completedDates, today];
        return { ...h, completedDates: nextDates };
      })
    }));
  };

  const updateGoalProgress = (goalId, delta) => {
    setDb((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, progress: Math.min(100, Math.max(0, g.progress + delta)) } : g
      )
    }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 space-y-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
          <h1 className="text-lg font-semibold">Mục tiêu Chiến lược (Goals & Milestones)</h1>
          {db.goals.map((g) => (
            <div key={g.id} className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{g.category}</span>
                <span className="font-mono text-zinc-500">Mục tiêu: {g.targetDate}</span>
              </div>
              <div className="font-semibold text-sm">{g.title}</div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${g.progress}%` }} />
                </div>
                <span className="font-bold w-10 text-right">{g.progress}%</span>
                <button
                  onClick={() => updateGoalProgress(g.id, 5)}
                  className="px-2 py-1 rounded bg-zinc-200 dark:bg-zinc-800 font-semibold"
                >
                  +5%
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 text-xs">
          <h2 className="text-lg font-semibold">Sustainable Habits (Phục hồi linh hoạt)</h2>
          <p className="text-zinc-500">
            Tập trung vào tính nhất quán dài hạn thay vì áp lực chuỗi streak cứng nhắc.
          </p>
          {db.habits.map((h) => {
            const doneToday = h.completedDates.includes(hcmClock.isoDate);
            return (
              <div
                key={h.id}
                onClick={() => toggleHabitToday(h.id)}
                className="cursor-pointer p-3.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between hover:border-indigo-400"
              >
                <div>
                  <div className="font-semibold text-sm">{h.name}</div>
                  <div className="text-zinc-500 mt-0.5">
                    Đã thực hiện {h.completedDates.length} buổi · Mục tiêu {h.targetPerWeek} buổi/tuần
                  </div>
                </div>
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center border ${
                    doneToday ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-zinc-300 dark:border-zinc-700'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 9: AI PLANNER — PERSONAL SCHEDULING ENGINE (APPLY PLAN + UNDO)
 * ============================================================================
 */
function AIPlannerModule({ db, setDb, hcmClock, recordAudit, handleUndoAudit, showToast }) {
  const [mode, setMode] = useState('AI-Assisted'); // Manual | AI-Assisted | Auto-Plan
  const [nlRequest, setNlRequest] = useState(
    'Tuần này tôi cần ưu tiên hoàn thành Proposal GEN.IMPACT, bài tập nhóm CSDL ITS302 và bài tập Toán kinh tế 2 MAE702 mà không trùng lịch học cố định.'
  );
  const [proposedBlocks, setProposedBlocks] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastAppliedAuditId, setLastAppliedAuditId] = useState(null);

  // Build real conflict-free schedule blocks from actual database tasks & fixed events
  const generateSmartPlan = async () => {
    setIsGenerating(true);
    try {
      const openTasks = db.tasks
        .filter((t) => t.status !== 'Done' && t.status !== 'Archived')
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 5);

      const candidateSlots = [
        { date: hcmClock.isoDate, startTime: '19:30', endTime: '21:00' },
        { date: addDaysISO(hcmClock.isoDate, 1), startTime: '14:00', endTime: '16:00' },
        { date: addDaysISO(hcmClock.isoDate, 1), startTime: '19:30', endTime: '21:00' },
        { date: addDaysISO(hcmClock.isoDate, 2), startTime: '08:30', endTime: '10:30' },
        { date: addDaysISO(hcmClock.isoDate, 3), startTime: '14:00', endTime: '16:00' }
      ];

      // Filter out any slot overlapping with fixed events
      const safeSlots = candidateSlots.filter((slot) => {
        return !db.events.some(
          (ev) => ev.date === slot.date && ev.startTime < slot.endTime && slot.startTime < ev.endTime
        );
      });

      const proposals = openTasks.map((task, idx) => {
        const slot = safeSlots[idx % Math.max(1, safeSlots.length)] || {
          date: addDaysISO(hcmClock.isoDate, idx + 1),
          startTime: '20:00',
          endTime: '21:30'
        };
        return {
          id: 'prop_' + task.id,
          taskId: task.id,
          title: `[AI Plan] ${task.title}`,
          date: slot.date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          courseCode: task.courseCode,
          projectId: task.projectId,
          reasoning: `Ưu tiên ${task.priority} · Hạn chót ${task.deadline} · Khung giờ trống đã kiểm tra không trùng lịch học HUB.`
        };
      });

      setProposedBlocks(proposals);
      showToast(`Đã tạo đề xuất phân bổ ${proposals.length} khung giờ tập trung an toàn.`, 'success');
    } finally {
      setIsGenerating(false);
    }
  };

  const applyPlanToCalendar = () => {
    if (proposedBlocks.length === 0) return;
    const snapshot = JSON.parse(JSON.stringify(db));

    const createdEvents = proposedBlocks.map((b) => ({
      id: 'evt_aiplan_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title: b.title,
      description: b.reasoning,
      date: b.date,
      startTime: b.startTime,
      endTime: b.endTime,
      location: 'Focus Session',
      category: b.courseCode ? 'Assignment' : 'Focus Time',
      priority: 'High',
      status: 'CONFIRMED',
      isFixed: false,
      recurrence: 'Một lần',
      courseCode: b.courseCode || null,
      projectId: b.projectId || null,
      source: 'AI Weekly Planner (User Confirmed)',
      verificationStatus: 'CONFIRMED'
    }));

    const auditId = 'aud_plan_' + Date.now();
    setDb((prev) => ({
      ...prev,
      events: [...prev.events, ...createdEvents],
      auditLogs: [
        {
          id: auditId,
          timestamp: new Date().toISOString(),
          actor: 'AI Planner (Confirmed by User)',
          action: 'APPLY_WEEKLY_PLAN',
          summary: `Áp dụng ${createdEvents.length} time-block từ AI Weekly Planner vào Calendar`,
          canUndo: true,
          snapshot
        },
        ...prev.auditLogs
      ]
    }));
    setLastAppliedAuditId(auditId);
    setProposedBlocks([]);
    showToast('Đã ghi kế hoạch tuần vào Calendar! Bạn có thể nhấn Undo bất kỳ lúc nào.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AI Planner — Personal Scheduling Engine</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Đọc lịch học cố định HUB & danh sách task thực tế để tối ưu hóa thời gian biểu mà không bao giờ đè lên sự kiện đã khóa.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1">
          {['Manual', 'AI-Assisted', 'Auto-Plan'].map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                mode === m ? 'bg-white dark:bg-zinc-800 shadow-2xs' : 'text-zinc-500'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
        <div className="text-xs font-semibold">Yêu cầu Lập Kế Hoạch Bằng Ngôn Ngữ Tự Nhiên</div>
        <textarea
          rows="2"
          value={nlRequest}
          onChange={(e) => setNlRequest(e.target.value)}
          className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent text-xs sm:text-sm"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={generateSmartPlan}
            disabled={isGenerating}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isGenerating ? 'Đang phân tích khung giờ trống...' : 'Phân tích & Đề xuất Lịch Tuần'}</span>
          </button>

          {lastAppliedAuditId && (
            <button
              onClick={() => {
                handleUndoAudit(lastAppliedAuditId);
                setLastAppliedAuditId(null);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold"
            >
              <Undo2 className="w-4 h-4" />
              <span>Undo Kế Hoạch Vừa Áp Dụng</span>
            </button>
          )}
        </div>

        {/* Proposed Time Blocks Preview */}
        {proposedBlocks.length > 0 && (
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                Bản xem trước Kế hoạch Đề xuất (Chưa ghi vào lịch chính — Cần xác nhận)
              </div>
              <button
                onClick={applyPlanToCalendar}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                Apply Plan (Xác nhận ghi vào Calendar)
              </button>
            </div>

            <div className="space-y-2">
              {proposedBlocks.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">{b.title}</div>
                    <div className="text-zinc-500 mt-0.5">{b.reasoning}</div>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-mono font-semibold shrink-0">
                    {b.date} · {b.startTime}–{b.endTime}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 10: KNOWLEDGE BASE & SECOND BRAIN
 * ============================================================================
 */
function KnowledgeBaseModule({ db, setDb, hcmClock, showToast }) {
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('MIS');
  const [content, setContent] = useState('');

  const addNote = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const note = {
      id: 'kn_' + Date.now(),
      title: title.trim(),
      tag: tag.trim() || 'General',
      sourceType: 'User Note',
      linkedType: 'General',
      linkedId: null,
      updatedAt: hcmClock.isoDate,
      content: content.trim()
    };
    setDb((prev) => ({ ...prev, knowledgeNotes: [note, ...prev.knowledgeNotes] }));
    setTitle('');
    setContent('');
    showToast('Đã lưu ghi chú vào Knowledge Base.', 'success');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form
        onSubmit={addNote}
        className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3 text-xs h-fit"
      >
        <h1 className="text-lg font-semibold">Knowledge Base — Second Brain</h1>
        <p className="text-zinc-500">
          Phân tách rõ nguồn tri thức: <code>[Official Source]</code>, <code>[User Note]</code> và <code>[AI Summary]</code>.
        </p>
        <input
          required
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tiêu đề ghi chú / khái niệm..."
          className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
        />
        <input
          type="text"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="Tag liên kết (VD: ITS304, SQL, Fintech, K42)"
          className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
        />
        <textarea
          required
          rows="5"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Nội dung kiến thức, tổng hợp bài giảng hoặc nghiên cứu..."
          className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent"
        />
        <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold">
          Lưu vào Second Brain
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        {db.knowledgeNotes.map((kn) => (
          <div key={kn.id} className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold">
                #{kn.tag} · [{kn.sourceType}]
              </span>
              <span className="text-zinc-400">{kn.updatedAt}</span>
            </div>
            <h3 className="font-semibold text-sm">{kn.title}</h3>
            <p className="text-zinc-600 dark:text-zinc-300 whitespace-pre-line leading-relaxed">{kn.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 11: DOCUMENT LIBRARY (SOURCE GOVERNANCE & COHORT PROTECTION)
 * ============================================================================
 */
function DocumentLibraryModule({ db, setDb, setCaptureOpen, showToast }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Document Library — Kho Tài Liệu & Nguồn Xác Minh</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Quản lý tài liệu học vụ HUB, phân loại theo Khóa áp dụng (K42) và kiểm soát phiên bản.
          </p>
        </div>
        <button
          onClick={() => setCaptureOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
        >
          <Upload className="w-4 h-4" />
          <span>Tải lên Tài liệu mới (PDF / Ảnh / Excel / Text)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {db.documents.map((doc) => (
          <div
            key={doc.id}
            className="p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col justify-between space-y-3 text-xs"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-semibold">
                  Khóa áp dụng: {doc.cohort}
                </span>
                <VerificationBadge status={doc.verificationStatus} />
              </div>
              <h3 className="font-semibold text-sm">{doc.title}</h3>
              <div className="text-zinc-500">
                Đơn vị ban hành: {doc.issuingOrg} · Ngày: {doc.issueDate}
              </div>
              <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">{doc.summary}</p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-zinc-200/70 dark:border-zinc-800">
              <div className="flex flex-wrap gap-1">
                {doc.tags?.map((tg) => (
                  <span key={tg} className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-[10px]">
                    {tg}
                  </span>
                ))}
              </div>
              {doc.verificationStatus !== 'VERIFIED' && (
                <button
                  onClick={() => {
                    setDb((prev) => ({
                      ...prev,
                      documents: prev.documents.map((d) =>
                        d.id === doc.id ? { ...d, verificationStatus: 'VERIFIED' } : d
                      )
                    }));
                    showToast('Đã xác minh tài liệu.', 'success');
                  }}
                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  Xác minh nguồn
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 12: ARCHIVE & AI AUDIT LOGS
 * ============================================================================
 */
function ArchiveAuditModule({ db, handleUndoAudit }) {
  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80">
        <h1 className="text-xl font-semibold tracking-tight">Archive & AI Governance Audit Logs</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Lịch sử toàn bộ thay đổi dữ liệu và hành động AI đã được người dùng xác nhận, kèm nút Undo khôi phục tức thì.
        </p>
      </div>

      <div className="bg-white dark:bg-[#14161D] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 space-y-3 text-xs">
        {db.auditLogs.map((log) => (
          <div
            key={log.id}
            className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{log.action}</span>
                <span className="text-zinc-400">· {new Date(log.timestamp).toLocaleString('vi-VN')}</span>
              </div>
              <div className="font-medium mt-1">{log.summary}</div>
            </div>
            {log.canUndo && (
              <button
                onClick={() => handleUndoAudit(log.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold shrink-0"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MODULE 13: SETTINGS, PRIVACY & DATA BACKUP
 * ============================================================================
 */
function SettingsModule({ db, setDb, showToast }) {
  const exportDataJSON = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eunoia-os-hub-k42-backup-${getHCMNow().isoDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất toàn bộ dữ liệu cá nhân & học vụ ra file JSON.', 'success');
  };

  const resetToInitialSeed = () => {
    const fresh = createInitialState();
    setDb(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('Đã khôi phục cơ sở dữ liệu về trạng thái khởi tạo chuẩn HUB K42.', 'info');
  };

  return (
    <div className="max-w-3xl space-y-5 text-xs">
      <div className="bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
        <h1 className="text-xl font-semibold tracking-tight">Hồ sơ Sinh viên & Cài đặt Hệ thống</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900">
            <div className="text-zinc-500">Trường</div>
            <div className="font-semibold mt-0.5">{db.profile.university}</div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900">
            <div className="text-zinc-500">Ngành & Chương trình đào tạo</div>
            <div className="font-semibold mt-0.5">{db.profile.program} ({db.profile.major})</div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900">
            <div className="text-zinc-500">Khóa học & Lớp sinh hoạt</div>
            <div className="font-semibold mt-0.5">Khóa {db.profile.cohort} — Lớp {db.profile.className}</div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900">
            <div className="text-zinc-500">Múi giờ mặc định</div>
            <div className="font-semibold mt-0.5">{db.profile.timezone} (UTC+7)</div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#14161D] p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
        <h2 className="text-sm font-semibold">Quyền riêng tư, Sao lưu & Kiểm soát Dữ liệu</h2>
        <p className="text-zinc-500">
          Toàn bộ dữ liệu được lưu trữ cục bộ an toàn trên trình duyệt của bạn. Bạn có toàn quyền xuất bản sao lưu JSON hoặc khôi phục lại trạng thái gốc.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            onClick={exportDataJSON}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>Export Toàn Bộ Dữ Liệu (JSON)</span>
          </button>
          <button
            onClick={resetToInitialSeed}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Khôi phục Dữ liệu Khởi tạo HUB K42</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * GLOBAL AI CAPTURE CENTER MODAL (MULTIMODAL GEMINI + HUMAN REVIEW & CONFIRM)
 * ============================================================================
 */
function AICaptureModal({ db, setDb, hcmClock, onClose, recordAudit, showToast }) {
  const [rawText, setRawText] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null); // { name, mimeType, base64, textContent }
  const [isProcessing, setIsProcessing] = useState(false);
  const [pipelineStep, setPipelineStep] = useState('');
  const [extractedPreview, setExtractedPreview] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    if (file.type.startsWith('image/') || file.type === 'application/pdf') {
      reader.onload = () => {
        const base64 = String(reader.result).split(',')[1];
        setUploadedFile({ name: file.name, mimeType: file.type, base64, textContent: null });
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        setUploadedFile({ name: file.name, mimeType: file.type || 'text/plain', base64: null, textContent: String(reader.result) });
      };
      reader.readAsText(file);
    }
  };

  // Run AI Extraction Pipeline (Gemini 3 Flash Preview + Deterministic Fallback)
  const runExtractionPipeline = async () => {
    const combinedInput = [rawText, uploadedFile?.textContent].filter(Boolean).join('\n\n').trim();
    if (!combinedInput && !uploadedFile?.base64) {
      showToast('Vui lòng nhập nội dung hoặc tải lên ảnh/tài liệu trước khi trích xuất.', 'warning');
      return;
    }

    setIsProcessing(true);
    setDuplicateWarning(null);
    setPipelineStep('1/4 Kiểm tra định dạng & Mã băm chống trùng lặp...');

    const contentHash = computeContentHash((uploadedFile?.name || '') + '|' + combinedInput);
    const existingDoc = db.documents.find((d) => d.hash === contentHash);
    if (existingDoc) {
      setDuplicateWarning(`Phát hiện nội dung/file trùng lặp với bản ghi đã lưu: "${existingDoc.title}". Hệ thống sẽ không nhân đôi dữ liệu.`);
    }

    setPipelineStep('2/4 Phân tích OCR / Ngữ nghĩa & Trích xuất cấu trúc bằng Gemini AI...');

    let parsedResult = null;
    try {
      const apiKey = '';
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

      const parts = [
        {
          text: `Bạn là AI Extraction Engine của Eunoia OS dành cho sinh viên HUB MIS K42.
Hãy trích xuất thông tin từ đầu vào sau thành JSON hợp lệ theo schema:
{
  "entityType": "EVENT" | "TASK" | "OPPORTUNITY" | "DOCUMENT",
  "title": "Tiêu đề ngắn gọn chính xác",
  "date": "YYYY-MM-DD (hôm nay là ${hcmClock.isoDate})",
  "startTime": "HH:MM",
  "endTime": "HH:MM",
  "location": "Địa điểm hoặc link",
  "category": "University | Exam | Assignment | Competition | Project | Personal",
  "courseCode": "Mã học phần nếu có hoặc chuỗi rỗng",
  "recurrence": "Hằng tuần | Một lần",
  "confidence": 0.92,
  "needsReview": false,
  "notes": "Ghi chú nguồn và những điểm cần sinh viên kiểm tra lại"
}
Quy tắc bắt buộc: Không đoán mò ngày giờ nếu không có trong văn bản; nếu thiếu giờ thì đặt startTime="09:00", endTime="10:00" và needsReview=true.
Nội dung văn bản: ${combinedInput || '(Xem file đính kèm)'}`
        }
      ];

      if (uploadedFile?.base64) {
        parts.push({
          inlineData: {
            mimeType: uploadedFile.mimeType,
            data: uploadedFile.base64
          }
        });
      }

      const data = await fetchWithBackoff(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });

      const textResp = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (textResp) {
        parsedResult = JSON.parse(textResp);
      }
    } catch (err) {
      // Deterministic local NLP fallback if offline/throttled
      const lower = combinedInput.toLowerCase();
      const isExam = lower.includes('thi') || lower.includes('kthp');
      const isOpp = lower.includes('cuộc thi') || lower.includes('hackathon') || lower.includes('giải thưởng') || lower.includes('ybox');
      const isTask = lower.includes('nhắc') || lower.includes('hoàn thành') || lower.includes('nộp') || lower.includes('bài tập');

      const timeMatch = combinedInput.match(/(\d{1,2})\s*(?:giờ|h|:)\s*(\d{0,2})\s*(?:đến|-|–)\s*(\d{1,2})\s*(?:giờ|h|:)\s*(\d{0,2})/i);
      const startTime = timeMatch
        ? `${String(timeMatch[1]).padStart(2, '0')}:${String(timeMatch[2] || '00').padStart(2, '0')}`
        : '09:00';
      const endTime = timeMatch
        ? `${String(timeMatch[3]).padStart(2, '0')}:${String(timeMatch[4] || '00').padStart(2, '0')}`
        : '10:30';

      const courseMatch = combinedInput.match(/\b([A-Z]{3}\d{3})\b/);

      parsedResult = {
        entityType: isOpp ? 'OPPORTUNITY' : isTask && !timeMatch ? 'TASK' : 'EVENT',
        title: uploadedFile?.name || combinedInput.slice(0, 70),
        date: hcmClock.isoDate,
        startTime,
        endTime,
        location: isOpp ? 'Online / TP.HCM' : 'Cơ sở HUB',
        category: isExam ? 'Exam' : isOpp ? 'Competition' : isTask ? 'Assignment' : 'University',
        courseCode: courseMatch ? courseMatch[1] : '',
        recurrence: lower.includes('thứ') || lower.includes('tuần') ? 'Hằng tuần' : 'Một lần',
        confidence: timeMatch ? 0.89 : 0.72,
        needsReview: !timeMatch,
        notes: 'Trích xuất tự động — Vui lòng rà soát kỹ ngày giờ và trạng thái xác minh trước khi lưu.'
      };
    }

    setPipelineStep('3/4 Kiểm tra xung đột lịch & Chuẩn bị giao diện Review...');
    setExtractedPreview({
      ...parsedResult,
      sourceName: uploadedFile?.name || 'Natural Language Quick Capture',
      contentHash
    });
    setIsProcessing(false);
    setPipelineStep('');
  };

  // Confirm & Persist into Database
  const confirmAndPersist = () => {
    if (!extractedPreview) return;
    const snapshot = JSON.parse(JSON.stringify(db));
    const item = extractedPreview;

    if (item.entityType === 'TASK') {
      const newTask = {
        id: 'tsk_cap_' + Date.now(),
        title: item.title,
        description: item.notes,
        category: item.category || 'Personal',
        priority: 'High',
        deadline: item.date || hcmClock.isoDate,
        estimatedMinutes: 90,
        status: 'Todo',
        courseCode: item.courseCode || null,
        projectId: null,
        scheduledSlot: null,
        subtasks: []
      };
      setDb((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      recordAudit('AI_CAPTURE_TASK', `Xác nhận lưu Task từ AI Capture: ${item.title}`, snapshot);
      showToast('Đã lưu Task mới vào My Tasks!', 'success');
    } else if (item.entityType === 'OPPORTUNITY') {
      const newOpp = {
        id: 'opp_cap_' + Date.now(),
        title: item.title,
        category: item.category || 'Competition',
        organizer: item.location || 'Đơn vị tổ chức (Cần xác minh)',
        format: 'Cần xác minh',
        deadline: item.date || addDaysISO(hcmClock.isoDate, 14),
        cost: 'Miễn phí',
        award: item.notes,
        skills: ['Product Management', 'Business Analytics'],
        officialUrl: 'https://ybox.vn',
        status: 'Open',
        verificationStatus: 'NEEDS_VERIFICATION',
        fitScore: 88,
        tier: 'Apply Now',
        aiReason: 'Trích xuất qua AI Capture Center và đã được người dùng xác nhận.'
      };
      setDb((prev) => ({ ...prev, opportunities: [newOpp, ...prev.opportunities] }));
      recordAudit('AI_CAPTURE_OPPORTUNITY', `Xác nhận lưu Opportunity: ${item.title}`, snapshot);
      showToast('Đã lưu Cơ hội mới vào Events & Opportunities!', 'success');
    } else {
      // EVENT (with duplicate event guard)
      const dupEvent = db.events.find(
        (e) =>
          e.title.trim().toLowerCase() === item.title.trim().toLowerCase() &&
          e.date === item.date &&
          e.startTime === item.startTime
      );
      if (dupEvent) {
        showToast('Sự kiện trùng khớp hoàn toàn đã có trên Calendar. Không tạo bản sao!', 'info');
        onClose();
        return;
      }

      const newEv = {
        id: 'evt_cap_' + Date.now(),
        title: item.title,
        description: item.notes,
        date: item.date || hcmClock.isoDate,
        startTime: item.startTime || '09:00',
        endTime: item.endTime || '10:30',
        location: item.location || 'HUB',
        category: item.category || 'University',
        priority: 'High',
        status: 'CONFIRMED',
        isFixed: item.category === 'University',
        recurrence: item.recurrence || 'Một lần',
        courseCode: item.courseCode || null,
        projectId: null,
        source: `AI Capture (${item.sourceName})`,
        verificationStatus: item.needsReview ? 'NEEDS_REVIEW' : 'CONFIRMED'
      };
      setDb((prev) => ({ ...prev, events: [...prev.events, newEv] }));
      recordAudit('AI_CAPTURE_EVENT', `Xác nhận lưu Sự kiện từ AI Capture: ${item.title}`, snapshot);
      showToast('Đã đồng bộ sự kiện vào Calendar!', 'success');
    }

    // Also archive source document metadata if a file was uploaded
    if (uploadedFile) {
      setDb((prev) => ({
        ...prev,
        documents: [
          {
            id: 'doc_cap_' + Date.now(),
            title: uploadedFile.name,
            issuingOrg: 'Tải lên qua AI Capture Center',
            docType: item.entityType,
            cohort: 'K42',
            issueDate: hcmClock.isoDate,
            verificationStatus: 'CONFIRMED',
            hash: item.contentHash,
            summary: item.notes || item.title,
            tags: ['AI Capture', item.category]
          },
          ...prev.documents
        ]
      }));
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#151821] border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="font-semibold text-base">AI Capture Center — Capture Once, Organize Automatically</h2>
              <p className="text-[11px] text-zinc-500">
                Hỗ trợ Ảnh chụp TKB/Lịch thi, PDF, CSV, Văn bản thông báo cuộc thi hoặc Ngôn ngữ tự nhiên.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Section */}
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRawText('Tôi có lớp Toán kinh tế 2 (MAE702) thứ Ba từ 13 giờ đến 17 giờ 05 tại Giảng đường A102.')}
              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-[11px]"
            >
              Mẫu 1: Lịch học tự nhiên
            </button>
            <button
              type="button"
              onClick={() => setRawText('Nhắc tôi hoàn thành proposal GEN.IMPACT trước ngày 2026-12-20.')}
              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-[11px]"
            >
              Mẫu 2: Nhắc việc & Deadline
            </button>
            <button
              type="button"
              onClick={() =>
                setRawText(
                  'Thông báo Cuộc thi Data & Fintech Challenge 2026 do HUB & Đối tác tổ chức. Hạn đăng ký: 2026-12-15. Giải thưởng 50 triệu đồng.'
                )
              }
              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-[11px]"
            >
              Mẫu 3: Thông báo cuộc thi
            </button>
          </div>

          <textarea
            rows="3"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Dán nội dung thông báo, lịch học, lịch thi hoặc gõ yêu cầu tự nhiên..."
            className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent text-xs sm:text-sm outline-none focus:border-indigo-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-900/40">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-indigo-600 dark:text-indigo-400">
              <Upload className="w-4 h-4" />
              <span>{uploadedFile ? `Đã chọn: ${uploadedFile.name}` : 'Tải lên Ảnh (JPG/PNG/WEBP), PDF, CSV, TXT...'}</span>
              <input type="file" onChange={handleFileChange} className="hidden" />
            </label>
            {uploadedFile && (
              <button
                type="button"
                onClick={() => setUploadedFile(null)}
                className="text-rose-500 hover:underline"
              >
                Gỡ file
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={runExtractionPipeline}
            disabled={isProcessing}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isProcessing ? pipelineStep : 'Chạy Pipeline Trích Xuất & Kiểm Tra Trùng Lặp'}</span>
          </button>
        </div>

        {/* Duplicate Warning */}
        {duplicateWarning && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{duplicateWarning}</span>
          </div>
        )}

        {/* HUMAN REVIEW & CONFIRM INTERFACE */}
        {extractedPreview && (
          <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/80 border border-indigo-200 dark:border-indigo-900/60 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Bước 11/15: Human Review & Confirm (Độ tin cậy AI: {Math.round((extractedPreview.confidence || 0.85) * 100)}%)
              </span>
              <VerificationBadge status={extractedPreview.needsReview ? 'NEEDS_REVIEW' : 'EXTRACTED'} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Loại bản ghi đích</label>
                <select
                  value={extractedPreview.entityType}
                  onChange={(e) => setExtractedPreview({ ...extractedPreview, entityType: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  <option value="EVENT">Sự kiện Lịch (Calendar Event)</option>
                  <option value="TASK">Công việc (Task & Deadline)</option>
                  <option value="OPPORTUNITY">Cơ hội / Cuộc thi (Opportunity)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Danh mục</label>
                <input
                  type="text"
                  value={extractedPreview.category}
                  onChange={(e) => setExtractedPreview({ ...extractedPreview, category: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-zinc-500 block mb-1">Tiêu đề trích xuất (Có thể chỉnh sửa)</label>
              <input
                type="text"
                value={extractedPreview.title}
                onChange={(e) => setExtractedPreview({ ...extractedPreview, title: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-semibold"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Ngày</label>
                <input
                  type="date"
                  value={extractedPreview.date}
                  onChange={(e) => setExtractedPreview({ ...extractedPreview, date: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Bắt đầu</label>
                <input
                  type="time"
                  value={extractedPreview.startTime}
                  onChange={(e) => setExtractedPreview({ ...extractedPreview, startTime: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Kết thúc</label>
                <input
                  type="time"
                  value={extractedPreview.endTime}
                  onChange={(e) => setExtractedPreview({ ...extractedPreview, endTime: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExtractedPreview(null)}
                className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700"
              >
                Hủy trích xuất
              </button>
              <button
                type="button"
                onClick={confirmAndPersist}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Xác nhận & Lưu vào Cơ sở dữ liệu
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * GLOBAL SOURCE-AWARE AI ASSISTANT DRAWER
 * ============================================================================
 */
function GlobalAIAssistantDrawer({ db, academicStats, hcmClock, onClose }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'm_init',
      role: 'assistant',
      answer:
        'Xin chào! Tôi là Trợ lý Học vụ & Điều hành Eunoia OS (HUB MIS K42 – Lớp DH42HT02). Mọi câu trả lời của tôi đều truy xuất trực tiếp từ cơ sở dữ liệu đã xác minh của bạn.',
      source: 'Hồ sơ HUB K42 & Cơ sở dữ liệu Eunoia OS',
      confidence: '100% Dữ liệu thực tế'
    }
  ]);

  const quickPrompts = [
    'Hôm nay tôi có lịch học và deadline gì?',
    'Tín chỉ ĐKHP và GPA hiện tại của tôi ra sao?',
    'Điểm rèn luyện 2026–2027 hiện tại của tôi là bao nhiêu?',
    'Còn điểm nào trong CTĐT K42 đang mâu thuẫn hoặc chờ xác minh?'
  ];

  const askAssistant = async (promptText) => {
    const q = (promptText || query).trim();
    if (!q) return;
    setQuery('');
    setMessages((prev) => [...prev, { id: 'u_' + Date.now(), role: 'user', answer: q }]);
    setLoading(true);

    // Build grounded context from actual database
    const todayEvs = db.events.filter((e) => e.date === hcmClock.isoDate);
    const contextSummary = {
      date: hcmClock.isoDate,
      profile: `${db.profile.className} - ${db.profile.cohort} - ${db.profile.program}`,
      todayEvents: todayEvs.map((e) => `${e.startTime}-${e.endTime}: ${e.title} (${e.location})`),
      openTasksCount: db.tasks.filter((t) => t.status !== 'Done').length,
      registeredCredits: `${academicStats.totalRegisteredCredits} TC (HK01: 16 TC, HK02: 28 TC - Trạng thái REGISTERED, chưa phải COMPLETED)`,
      completedCredits: academicStats.completedCredits,
      gpa4: academicStats.gpa4 || 'Chưa có học phần nào nhập đủ 4 đầu điểm',
      conductScore: `${academicStats.confirmedConduct}/100đ xác nhận, +${academicStats.pendingConduct}đ chờ duyệt`,
      validationIssues: db.validationIssues.map((v) => v.title)
    };

    try {
      const apiKey = '';
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

      const payload = {
        contents: [
          {
            parts: [
              {
                text: `Dữ liệu thực tế từ database Eunoia OS:\n${JSON.stringify(contextSummary, null, 2)}\n\nCâu hỏi sinh viên: ${q}\n\nHãy trả lời ngắn gọn, chính xác, trích dẫn nguồn dữ liệu và không bịa đặt số liệu.`
              }
            ]
          }
        ]
      };

      const res = await fetchWithBackoff(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const aiText = res?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (aiText) {
        setMessages((prev) => [
          ...prev,
          {
            id: 'a_' + Date.now(),
            role: 'assistant',
            answer: aiText,
            source: 'Eunoia OS Real-time DB + Gemini 3 Flash',
            confidence: 'Verified Grounded'
          }
        ]);
        setLoading(false);
        return;
      }
    } catch (e) {
      // Deterministic grounded fallback
    }

    // Deterministic Grounded Response Builder
    const lower = q.toLowerCase();
    let answer = '';
    let source = 'Cơ sở dữ liệu Eunoia OS (HUB K42)';

    if (lower.includes('gpa') || lower.includes('tín chỉ')) {
      answer = `Bạn đang có **${academicStats.totalRegisteredCredits} tín chỉ ở trạng thái REGISTERED** (HK01/2026–2027: 16 TC; HK02/2026–2027: 28 TC). Số tín chỉ đã tích lũy: **${academicStats.completedCredits}/123 TC**. GPA tích lũy hiện tại: **${
        academicStats.gpa4 ? academicStats.gpa4 + '/4.00' : 'Chưa đủ dữ liệu điểm thành phần'
      }**. Lưu ý: Thang điểm 13 bậc đang ở trạng thái NEEDS_VERIFICATION cho K42.`;
      source = 'Hồ sơ ĐKHP 2026–2027 & Bảng điểm thành phần';
    } else if (lower.includes('rèn luyện')) {
      answer = `Điểm rèn luyện năm học 2026–2027 hiện tại của bạn: **${academicStats.confirmedConduct}/100 điểm** đã xác nhận chính thức, và **+${academicStats.pendingConduct} điểm** đang chờ duyệt minh chứng.`;
      source = 'Phiếu đánh giá kết quả rèn luyện HUB 2026–2027';
    } else if (lower.includes('mâu thuẫn') || lower.includes('xác minh') || lower.includes('ctđt')) {
      answer = `Phát hiện thông tin chưa thống nhất cần kiểm tra trước khi kết luận tốt nghiệp:\n• ${db.validationIssues
        .map((v) => v.title)
        .join('\n• ')}`;
      source = 'Kiểm toán CTĐT HTTT & Chuyển đổi số K42';
    } else {
      answer = `Hôm nay (${hcmClock.isoDate}) bạn có **${todayEvs.length} lịch trình** (${
        todayEvs.map((e) => `${e.startTime} ${e.title}`).join('; ') || 'Trống'
      }) và **${db.tasks.filter((t) => t.status !== 'Done').length} công việc** đang theo dõi.`;
      source = 'Calendar Engine & Task Manager';
    }

    setMessages((prev) => [
      ...prev,
      {
        id: 'a_' + Date.now(),
        role: 'assistant',
        answer,
        source,
        confidence: '100% Truy xuất DB thực tế'
      }
    ]);
    setLoading(false);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[420px] bg-white dark:bg-[#14161D] border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col">
      <div className="h-16 px-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <span className="font-semibold text-sm">Source-Aware AI Assistant</span>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3.5 rounded-2xl ${
              m.role === 'user'
                ? 'bg-indigo-600 text-white ml-8'
                : 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 mr-4 space-y-2'
            }`}
          >
            <div className="whitespace-pre-line leading-relaxed">{m.answer}</div>
            {m.source && (
              <div className="pt-1.5 border-t border-zinc-200/70 dark:border-zinc-800 text-[10px] text-zinc-500 flex items-center justify-between">
                <span>Nguồn: {m.source}</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">{m.confidence}</span>
              </div>
            )}
          </div>
        ))}
        {loading && <div className="text-xs text-zinc-400 animate-pulse">Đang truy xuất cơ sở dữ liệu...</div>}
      </div>

      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              onClick={() => askAssistant(qp)}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-left"
            >
              {qp}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAssistant(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hỏi AI về lịch học, GPA, tín chỉ, điểm rèn luyện..."
            className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent text-xs outline-none"
          />
          <button type="submit" className="p-2 rounded-xl bg-indigo-600 text-white">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}