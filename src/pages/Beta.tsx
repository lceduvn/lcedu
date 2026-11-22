import React from 'react';
import { Link } from 'react-router-dom';

export default function Beta() {
  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Beta Hub</h1>
      <p className="mb-4 text-gray-700">
        Đây là khu vực thử nghiệm các tính năng mới, chỉ hiển thị trên môi trường beta (<code>https://lcedu-vn.web.app</code>).
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <Link to="/beta/quiz" className="text-indigo-600 hover:underline">
            Mô phỏng Quiz (Beta)
          </Link>
        </li>
        {/* Thêm các link beta khác nếu cần */}
      </ul>
    </div>
  );
}
