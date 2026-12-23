
using System;


namespace jumptest
{
   
    public interface ITestCaseUserLogic : ITestCaseLogic
    {
        // User-defined methods
    }

    public class TestCaseUserLogic : TestCaseLogic, ITestCaseUserLogic
    {
        public TestCaseUserLogic()
        {
           
        }
        
    }
}

