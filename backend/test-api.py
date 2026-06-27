import requests

url = "http://127.0.0.1:8000/api/predict-segment"
files = {'file': open('data/customer_churn.csv', 'rb')}

response = requests.post(url, files=files)
data = response.json()

print("Status:", response.status_code)
print("Total:", data.get('total'))
print()
print("Segment Summary:")
for seg, info in data.get('segment_summary', {}).items():
    print(f"{seg}: {info}") #testing 