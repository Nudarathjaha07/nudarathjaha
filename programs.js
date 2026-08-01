const programs = [
  {
    id: 1,
    title: 'Even or Odd',
    description: 'Checks whether a given number is even or odd.',
    code: 'n = int(input("Enter a number: "))\n\nif n % 2 == 0:\n    print("Even")\nelse:\n    print("Odd")',
    requiresInput: true
  },
  {
    id: 2,
    title: 'Largest of Two Numbers',
    description: 'Compares two numbers and prints the larger one.',
    code: 'a = int(input("Enter first number: "))\nb = int(input("Enter second number: "))\n\nif a > b:\n    print("Largest number:", a)\nelif b > a:\n    print("Largest number:", b)\nelse:\n    print("Both are Equal")',
    requiresInput: true
  },
  {
    id: 3,
    title: 'Grade Calculator',
    description: 'Assigns a grade based on the marks entered.',
    code: 'marks = int(input("Enter your marks: "))\n\nif marks >= 90:\n    print("Grade: A")\nelif marks >= 75:\n    print("Grade: B")\nelif marks >= 60:\n    print("Grade: C")\nelif marks >= 35:\n    print("Grade: D")\nelse:\n    print("Grade: F")',
    requiresInput: true
  },
  {
    id: 4,
    title: 'Leap Year Checker',
    description: 'Determines whether a year is a leap year.',
    code: 'year = int(input("Enter a year: "))\n\nif (year % 400 == 0) or (year % 4 == 0 and year % 100 != 0):\n    print(year, "is a Leap Year")\nelse:\n    print(year, "is Not a Leap Year")',
    requiresInput: true
  },
  {
    id: 5,
    title: 'Electricity Bill',
    description: 'Calculates the electricity bill from unit consumption.',
    code: 'units = int(input("Enter the number of units consumed: "))\n\nif units <= 100:\n    bill = units * 1.5\nelif units <= 200:\n    bill = (100 * 1.5) + ((units - 100) * 2.5)\nelse:\n    bill = (100 * 1.5) + (100 * 2.5) + ((units - 200) * 4)\n\nprint("Electricity Bill = Rs", bill)',
    requiresInput: true
  },
  {
    id: 6,
    title: 'Password Validation',
    description: 'Checks if a password meets strength rules.',
    code: 'password = input("Enter Password: ")\n\nif len(password) < 8:\n    print("Invalid Password")\nelse:\n    upper = False\n    lower = False\n    digit = False\n    special = False\n\n    for ch in password:\n        if ch.isupper():\n            upper = True\n        elif ch.islower():\n            lower = True\n        elif ch.isdigit():\n            digit = True\n        elif ch in "!@#$%^&*":\n            special = True\n\n    if upper and lower and digit and special:\n        print("Valid Password")\n    else:\n        print("Invalid Password")',
    requiresInput: true
  },
  {
    id: 7,
    title: 'Login Authentication',
    description: 'Validates a username and password combination.',
    code: 'username = input("Enter Username: ")\npassword = input("Enter Password: ")\n\ncorrect_username = "admin"\ncorrect_password = "Admin@123"\n\nif username == correct_username and password == correct_password:\n    print("Login Successful")\nelse:\n    print("Invalid Username or Password")',
    requiresInput: true
  },
  {
    id: 8,
    title: 'FizzBuzz',
    description: 'Prints the classic FizzBuzz sequence up to 15.',
    code: 'for i in range(1, 16):\n    if i % 3 == 0 and i % 5 == 0:\n        print("FizzBuzz")\n    elif i % 3 == 0:\n        print("Fizz")\n    elif i % 5 == 0:\n        print("Buzz")\n    else:\n        print(i)',
    requiresInput: false
  },
  {
    id: 9,
    title: 'ATM Withdrawal',
    description: 'Simulates a bank withdrawal request.',
    code: 'balance = 1000\nwithdraw = int(input("Enter amount: "))\n\nif withdraw <= balance:\n    print("Transaction Successful")\n    print("Remaining Balance:", balance - withdraw)\nelse:\n    print("Insufficient Balance")',
    requiresInput: true
  },
  {
    id: 10,
    title: 'Loan Eligibility',
    description: 'Checks whether a user qualifies for a loan.',
    code: 'age = int(input("Enter age: "))\nsalary = int(input("Enter salary: "))\ncredit_score = int(input("Enter credit score: "))\n\nif age >= 21 and salary >= 25000 and credit_score >= 700:\n    print("Eligible for Loan")\nelse:\n    print("Not Eligible")',
    requiresInput: true
  }
];
