export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'inventory_manager' | 'staff';
  is_active: boolean;
  created_at: string;
}

export interface Item {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  description: string | null;
  unit: string;
  current_stock: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  items_count: number;
}

export interface ItemReceipt {
  id: number;
  item_id: number;
  item_name: string;
  received_by: number;
  received_by_name: string;
  quantity_received: number;
  supplier_name: string | null;
  challan_no: string | null;
  quality_status: 'good' | 'damaged' | 'partial';
  bill_status: 'paid' | 'unpaid' | 'pending';
  receipt_date: string;
  created_at: string;
}

export interface ItemRequest {
  id: number;
  item_id: number;
  item_name: string;
  requested_by: number;
  requested_by_name: string;
  approved_by: number | null;
  approved_by_name: string | null;
  quantity_requested: number;
  purpose: string | null;
  department: string | null;
  recipient_room: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'issued';
  rejection_reason: string | null;
  requested_at: string;
  reviewed_at: string | null;
}

export interface ItemIssuance {
  id: number;
  request_id: number | null;
  item_id: number;
  item_name: string;
  issued_by: number;
  issued_by_name: string;
  quantity_issued: number;
  recipient_name: string | null;
  recipient_room: string | null;
  recipient_dept: string | null;
  issued_date: string;
  created_at: string;
  new_stock?: number;
}

export interface Tender {
  id: number;
  created_by: number;
  created_by_name: string;
  title: string;
  rfq_number: string | null;
  description: string | null;
  submission_deadline: string | null;
  status: 'draft' | 'published' | 'closed' | 'cancelled';
  published_at: string | null;
  created_at: string;
}

export interface Notification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  table_name: string | null;
  record_id: number | null;
  details: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    lastPage: number;
  };
}

export interface ApiError {
  code: string;
  message: string;
  details: Array<{ field: string; message: string }>;
}
