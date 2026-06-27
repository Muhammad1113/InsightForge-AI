import requests

url = "http://127.0.0.1:8000/api/predict-churn"

# Test 1 - Text file bhejo (CSV)
with open("test.txt", "w") as f:
    f.write("This is not CSV file")

files = {'file': open('test.txt', 'rb')}
response = requests.post(url, files=files)
print("Test 1 - Wrong file type:")
print("Status:", response.status_code)
print("Response:", response.json())
print()