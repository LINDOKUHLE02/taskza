import os
migrations_dir = os.path.join(os.getcwd(), 'supabase', 'migrations')
print(os.listdir(migrations_dir))