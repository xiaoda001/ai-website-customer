import Link from "next/link";
import { BrandMark } from "./brand-mark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link className="brand brand-light" href="/">
            <BrandMark />
            <b>云迹科技</b>
          </Link>
        </div>
        <div>
          <b>产品与服务</b>
          <Link href="/products">智能清洁产品</Link>
          <Link href="/support">售后支持</Link>
          <Link href="/contact">联系我们</Link>
        </div>
        <div>
          <b>了解云迹</b>
          <Link href="/about">关于我们</Link>
          <Link href="/login">员工登录</Link>
        </div>
        <div className="footer-contact">
          <b>服务时间</b>
          <span>周一至周日 9:00–18:00</span>
          <span>智能客服全天在线</span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 云迹科技</span>
      </div>
    </footer>
  );
}
