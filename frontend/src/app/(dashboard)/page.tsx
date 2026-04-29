'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Package, AlertTriangle, ClipboardList, TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import Link from 'next/link';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';

interface DashboardStats {
  totalItems: number;
  lowStockItems: number;
  pendingRequests: number;
  recentIssuances: number;
}

interface LowStockItem {
  id: number;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  low_stock_threshold: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [itemsRes, lowStockRes] = await Promise.all([
          api.get<{ meta: { total: number } }>('/items?limit=1'),
          api.get<{ data: LowStockItem[] }>('/items/low-stock?limit=5'),
        ]);

        setStats({
          totalItems: itemsRes.meta?.total || 0,
          lowStockItems: lowStockRes.data.length,
          pendingRequests: 0,
          recentIssuances: 0,
        });
        setLowStock(lowStockRes.data);
      } catch {
        setError('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  if (loading) return <LoadingState message="Loading dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  const statCards = [
    {
      label: 'Total Items',
      value: stats?.totalItems || 0,
      icon: <Package className="h-6 w-6" />,
      color: 'bg-blue-50 text-blue-600',
      href: '/dashboard/items',
    },
    {
      label: 'Low Stock',
      value: stats?.lowStockItems || 0,
      icon: <AlertTriangle className="h-6 w-6" />,
      color: 'bg-red-50 text-red-600',
      href: '/dashboard/items?low_stock=true',
    },
    {
      label: 'Pending Requests',
      value: stats?.pendingRequests || 0,
      icon: <ClipboardList className="h-6 w-6" />,
      color: 'bg-yellow-50 text-yellow-600',
      href: '/dashboard/requests?status=pending',
    },
    {
      label: 'Recent Issuances',
      value: stats?.recentIssuances || 0,
      icon: <TrendingUp className="h-6 w-6" />,
      color: 'bg-green-50 text-green-600',
      href: '/dashboard/issuances',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`p-3 rounded-lg ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Low Stock Alert */}
      {lowStock.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Low Stock Alert</h2>
            <Link href="/dashboard/items?low_stock=true" className="text-sm text-blue-600 hover:text-blue-500 font-medium">
              View all
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {lowStock.map((item) => {
              const deficit = item.low_stock_threshold - item.current_stock;
              return (
                <div key={item.id} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-red-50 rounded-lg">
                      <ArrowDownRight className="h-4 w-4 text-red-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500">{item.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-red-600">
                      {item.current_stock} {item.unit}
                    </p>
                    <p className="text-xs text-gray-500">
                      Threshold: {item.low_stock_threshold}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link href="/dashboard/items" className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
            <Package className="h-5 w-5 text-gray-600" />
            <span className="text-sm text-gray-700">Browse Items</span>
          </Link>
          <Link href="/dashboard/requests" className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
            <ClipboardList className="h-5 w-5 text-gray-600" />
            <span className="text-sm text-gray-700">New Request</span>
          </Link>
          <Link href="/dashboard/receipts" className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
            <ArrowUpRight className="h-5 w-5 text-gray-600" />
            <span className="text-sm text-gray-700">Record Receipt</span>
          </Link>
          <Link href="/dashboard/issuances" className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
            <ArrowDownRight className="h-5 w-5 text-gray-600" />
            <span className="text-sm text-gray-700">Issue Stock</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
