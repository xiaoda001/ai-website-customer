import argparse
from getpass import getpass

from app.config import settings
from app.main import connect, hash_password, init_db


def main() -> None:
    parser = argparse.ArgumentParser(description="Securely reset or bootstrap the configured administrator.")
    parser.add_argument("--from-bootstrap-env", action="store_true",
                        help="Use BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD from the project environment.")
    args = parser.parse_args()
    init_db()

    default_username = settings.bootstrap_admin_username
    username = default_username if args.from_bootstrap_env else (
        input(f"要重置密码的管理员账号 [{default_username}]: ").strip() or default_username
    )
    if args.from_bootstrap_env:
        password = settings.bootstrap_admin_password
        if not password:
            raise SystemExit("BOOTSTRAP_ADMIN_PASSWORD 未设置，未修改账号。")
    else:
        password = getpass("输入新密码（至少 12 位）: ")
        confirm = getpass("再次输入新密码: ")
        if password != confirm:
            raise SystemExit("两次密码不一致，未修改账号。")
    if len(password) < 12:
        raise SystemExit("密码至少需要 12 位，未修改账号。")

    with connect() as db:
        user = db.execute("SELECT id,role FROM users WHERE username=%s", (username,)).fetchone()
        if user and user["role"] != "admin":
            raise SystemExit("该账号已被非管理员使用；为避免擅自提权，未修改账号。")
        if user:
            admin_id = user["id"]
            db.execute("UPDATE users SET password_hash=%s,active=TRUE WHERE id=%s",
                       (hash_password(password), admin_id))
            db.execute("DELETE FROM sessions WHERE user_id=%s", (admin_id,))
            message = "管理员密码已重置，旧登录会话已撤销。现在可以返回登录页重新登录。"
        elif args.from_bootstrap_env:
            created = db.execute("""INSERT INTO users(username,display_name,password_hash,role)
                VALUES(%s,%s,%s,'admin') RETURNING id""",
                (username, "系统管理员", hash_password(password))).fetchone()
            db.execute("DELETE FROM sessions WHERE user_id=%s", (created["id"],))
            message = "已根据环境变量创建管理员账号。现在可以返回登录页登录。"
        else:
            raise SystemExit("管理员账号不存在。可用 --from-bootstrap-env 按项目环境变量创建首个管理员。")
    print(message)


if __name__ == "__main__":
    main()
