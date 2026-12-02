import sys
sys.path.insert(0, r'C:\taskza')
with open(r'C:\Users\LindokuhleMonana\OneDrive - Lomeza Mining Services\Documents\TaskZA\taskza\src\app\book\[categoryId]\page.tsx', 'r') as f:
    content = f.read()
content = content.replace('TIME_SLOTS.map', 'validTimeSlots.map')
with open(r'C:\Users\LindokuhleMonana\OneDrive - Lomeza Mining Services\Documents\TaskZA\taskza\src\app\book\[categoryId]\page.tsx', 'w') as f:
    f.write(content)
print('Done')