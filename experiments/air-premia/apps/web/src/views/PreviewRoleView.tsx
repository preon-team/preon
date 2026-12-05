import { Link } from "react-router-dom";
import { IconArrowRight, IconUser, IconUsers } from "../components/Icons";
import { AirPremiaLogo } from "../components/AirPremiaBrand";
import "./PreviewRoleView.css";

export function PreviewRoleView() {
  return (
    <main className="preview-role">
      <header className="preview-role-header">
        <AirPremiaLogo />
        <span className="preview-role-product">PreOn</span>
      </header>

      <div className="preview-role-inner">
        <div className="preview-role-intro">
          <h1>
            에어프레미아
            <br />
            온보딩
          </h1>
          <p>입사 준비부터 온보딩 완주까지, 내 역할을 선택하세요.</p>
          <div className="preview-role-links">
            <Link
              to="/employee/preboarding"
              className="preview-role-card preview-role-card-primary"
            >
              <IconUser size={22} />
              <span>
                <strong>입사자</strong>
                <small>입사 안내 확인하고 시작하기</small>
              </span>
              <IconArrowRight size={20} />
            </Link>
            <Link to="/admin" className="preview-role-card">
              <IconUsers size={22} />
              <span>
                <strong>HR 관리자</strong>
                <small>기수, 서류, 교육 운영 확인하기</small>
              </span>
              <IconArrowRight size={20} />
            </Link>
            <Link to="/admin/mentor" className="preview-role-card">
              <IconUsers size={22} />
              <span><strong>현업 선임</strong><small>담당 입사자와 실무 준비 확인하기</small></span>
              <IconArrowRight size={20} />
            </Link>
          </div>
        </div>
        <img
          className="preview-role-photo"
          width={1440}
          height={960}
          src="/brand/wing-at-sunrise.webp"
          alt=""
          fetchPriority="high"
        />
      </div>
    </main>
  );
}
