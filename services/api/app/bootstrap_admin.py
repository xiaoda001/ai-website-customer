from getpass import getpass

from app.main import connect, hash_password, init_db


def main() -> None:
    init_db()
    with connect() as db:
        admins = db.execute("SELECT count(*) AS count FROM users WHERE role='admin' AND active=TRUE").fetchone()["count"]
    if admins:
        raise SystemExit("已有管理员账号。如需新增管理员，请从后台创建。")
    username = input("管理员账号（至少 3 位）: ").strip()
    display_name = input("显示姓名 [系统管理员]: ").strip() or "系统管理员"
    password = getpass("管理员密码（至少 12 位）: ")
    confirm = getpass("再次输入密码: ")
    if len(username) < 3 or len(password) < 12:
        raise SystemExit("账号至少 3 位，密码至少 12 位。")
    if password != confirm:
        raise SystemExit("两次密码不一致。")
    try:
        with connect() as db:
            db.execute("INSERT INTO users(username,display_name,password_hash,role) VALUES(%s,%s,%s,'admin')",
                       (username, display_name, hash_password(password)))
    except Exception as error:
        raise SystemExit(f"创建管理员失败：{error}") from error
    print("管理员账号已创建。请使用该账号登录 /login。")


if __name__ == "__main__":
    main()
