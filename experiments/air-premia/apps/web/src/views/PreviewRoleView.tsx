import { Link } from "react-router-dom";
import { IconArrowRight, IconUser, IconUsers } from "../components/Icons";
import { AirOjtLogo } from "../ojt/AirOjtBrand";
import "./PreviewRoleView.css";

export function PreviewRoleView() {
  return (
    <main className="preview-role">
      <header className="preview-role-header">
        <AirOjtLogo />
        <span className="preview-role-product">PreOn</span>
      </header>

      <div className="preview-role-inner">
        <div className="preview-role-intro">
          <h1>
            에어프레미아
            <br />
            온보딩
          </h1>
          <p>입사 준비부터 첫 업무 실습까지, 내 역할을 선택하세요.</p>
          <div className="preview-role-links">
            <Link
              to="/employee/preboarding"
              className="preview-role-card preview-role-card-primary"
            >
              <IconUser size={22} />
              <span>
                <strong>입사자로 시작하기</strong>
                <small>입사 안내 확인하고 시작하기</small>
              </span>
              <IconArrowRight size={20} />
            </Link>
            <Link to="/admin/preboarding" className="preview-role-card">
              <IconUsers size={22} />
              <span>
                <strong>관리자로 시작하기</strong>
                <small>입사 안내 설정과 교육 운영</small>
              </span>
              <IconArrowRight size={20} />
            </Link>
          </div>
        </div>
        <img
          className="preview-role-photo"
          width={1440}
          height={960}
          src="/ojt-brand/wing-at-sunrise.webp"
          alt=""
          fetchPriority="high"
        />
      </div>
    </main>
  );
}
