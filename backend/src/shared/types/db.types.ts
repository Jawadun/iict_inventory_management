export interface User {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: 'admin' | 'inventory_manager' | 'staff';
  is_active: boolean;
  created_at: Date;
}

export interface ItemCategory {
  id: number;
  name: string;
  description: string | null;
}

export interface Item {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  unit: string;
  current_stock: number;
  low_stock_threshold: number;
  created_at: Date;
}

export interface ItemReceipt {
  id: number;
  item_id: number;
  received_by: number;
  quantity_received: number;
  supplier_name: string | null;
  challan_no: string | null;
  quality_status: 'good' | 'damaged' | 'partial';
  bill_status: 'paid' | 'unpaid' | 'pending';
  receipt_date: Date;
  created_at: Date;
}

export interface ItemRequest {
  id: number;
  item_id: number;
  requested_by: number;
  approved_by: number | null;
  quantity_requested: number;
  purpose: string | null;
  department: string | null;
  recipient_room: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'issued';
  rejection_reason: string | null;
  requested_at: Date;
  reviewed_at: Date | null;
}

export interface ItemIssuance {
  id: number;
  request_id: number | null;
  item_id: number;
  issued_by: number;
  quantity_issued: number;
  recipient_name: string | null;
  recipient_room: string | null;
  recipient_dept: string | null;
  issued_date: Date;
  created_at: Date;
}

export interface TenderNotice {
  id: number;
  created_by: number;
  title: string;
  rfq_number: string | null;
  description: string | null;
  submission_deadline: Date | null;
  status: 'draft' | 'published' | 'closed' | 'cancelled';
  published_at: Date | null;
  created_at: Date;
}

export interface Notification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  is_read: boolean;
  created_at: Date;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  action: string;
  table_name: string | null;
  record_id: number | null;
  details: string | null;
  created_at: Date;
}
